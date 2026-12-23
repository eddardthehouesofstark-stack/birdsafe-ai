
import cv2
import time
import threading
from datetime import datetime, timezone
from collections import deque

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse

from simulation.controller import SimulationController


app = FastAPI(title="BIRDSAFE AI API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

lock = threading.Lock()
stop_event = threading.Event()

state = {
    "monitoring": False,
    "status": "offline",
    "camera": "Camera 0",
    "birds_detected": 0,
    "high_risk": 0,
    "last_warning": None,
    "error": None,
}

events = deque(maxlen=100)

# Latest camera frame and processed browser frame
latest_raw_frame = None
raw_frame_version = 0

latest_frame = None
frame_version = 0

worker_thread = None


def capture_worker(cap):
    """Continuously capture frames independently of AI inference."""
    global latest_raw_frame, raw_frame_version

    while not stop_event.is_set():
        success, frame = cap.read()

        if not success:
            with lock:
                state["error"] = "Camera frame could not be read."
                state["status"] = "error"

            stop_event.set()
            break

        with lock:
            latest_raw_frame = frame
            raw_frame_version += 1


def camera_worker():
    global latest_frame, frame_version

    cap = cv2.VideoCapture(0)

    if not cap.isOpened():
        with lock:
            state["monitoring"] = False
            state["status"] = "error"
            state["error"] = (
                "Could not open webcam. Check camera permissions."
            )

        cap.release()
        return

    capture_thread = None

    try:
        # Keep the camera buffer small to favor fresh frames.
        cap.set(cv2.CAP_PROP_BUFFERSIZE, 1)

        controller = SimulationController()

        with lock:
            state["monitoring"] = True
            state["status"] = "live"
            state["error"] = None

        # Start independent camera capture.
        capture_thread = threading.Thread(
            target=capture_worker,
            args=(cap,),
            daemon=True,
        )
        capture_thread.start()

        last_processed_version = -1

        while not stop_event.is_set():

            with lock:
                frame = latest_raw_frame
                current_version = raw_frame_version

            # Wait for a fresh camera frame.
            if frame is None or current_version == last_processed_version:
                time.sleep(0.003)
                continue

            # Work on a copy so capture can continue safely.
            frame = frame.copy()
            last_processed_version = current_version

            # AI processing remains unchanged.
            results = controller.process_frame(frame)

            bird_count = len(results)

            high_risk = sum(
                1 for bird in results
                if bird["risk"] == "HIGH"
            )

            for bird in results:
                x1, y1, x2, y2 = map(
                    int, bird["bbox"]
                )

                risk = bird["risk"]
                warning = bird["warning"]

                color = (
                    (60, 60, 230)
                    if risk == "HIGH"
                    else (70, 190, 70)
                )

                cv2.rectangle(
                    frame,
                    (x1, y1),
                    (x2, y2),
                    color,
                    2,
                )

                label = f"Bird {bird['bird_id']} | {risk}"

                cv2.putText(
                    frame,
                    label,
                    (x1, max(20, y1 - 10)),
                    cv2.FONT_HERSHEY_SIMPLEX,
                    0.55,
                    color,
                    2,
                )

                if warning:
                    event = {
                        "id": f"BS-{int(time.time() * 1000)}",
                        "bird_id": bird["bird_id"],
                        "risk": risk,
                        "distance": bird["distance"],
                        "time": datetime.now(
                            timezone.utc
                        ).isoformat(),
                        "type": "Collision risk warning",
                    }

                    with lock:
                        events.appendleft(event)
                        state["last_warning"] = event["time"]

            cv2.putText(
                frame,
                f"Birds: {bird_count} | High risk: {high_risk}",
                (15, 30),
                cv2.FONT_HERSHEY_SIMPLEX,
                0.7,
                (255, 255, 255),
                2,
            )

            # Encode only the latest processed frame.
            encoded, buffer = cv2.imencode(
                ".jpg",
                frame,
                [cv2.IMWRITE_JPEG_QUALITY, 70],
            )

            if encoded:
                with lock:
                    latest_frame = buffer.tobytes()
                    frame_version += 1

                    state["birds_detected"] = bird_count
                    state["high_risk"] = high_risk

    except Exception as exc:
        with lock:
            state["error"] = str(exc)
            state["status"] = "error"

    finally:
        stop_event.set()

        # Release camera and wait for capture thread.
        cap.release()

        if capture_thread and capture_thread.is_alive():
            capture_thread.join(timeout=2)

        with lock:
            state["monitoring"] = False

            if state["status"] != "error":
                state["status"] = "offline"


@app.get("/api/status")
def get_status():
    with lock:
        return dict(state)


@app.get("/api/events")
def get_events():
    with lock:
        return list(events)


@app.post("/api/start")
def start_monitoring():
    global worker_thread

    with lock:
        if worker_thread and worker_thread.is_alive():
            return {
                "message": "Monitoring is already running"
            }

        stop_event.clear()
        state["status"] = "starting"
        state["error"] = None

    worker_thread = threading.Thread(
        target=camera_worker,
        daemon=True,
    )

    worker_thread.start()

    return {"message": "Monitoring is starting"}


@app.post("/api/stop")
def stop_monitoring():
    stop_event.set()

    with lock:
        state["status"] = "stopping"

    return {"message": "Monitoring is stopping"}


def video_generator():
    last_version = -1
    frame_interval = 1 / 15
    last_sent = 0

    while True:
        now = time.monotonic()

        if now - last_sent < frame_interval:
            time.sleep(0.005)
            continue

        with lock:
            frame = latest_frame
            version = frame_version
            monitoring = state["monitoring"]

        if not monitoring:
            if frame is not None and version != last_version:
                pass
            else:
                time.sleep(0.1)
                continue

        if frame is None or version == last_version:
            time.sleep(0.005)
            continue

        yield (
            b"--frame\r\n"
            b"Content-Type: image/jpeg\r\n"
            b"Content-Length: "
            + str(len(frame)).encode()
            + b"\r\n\r\n"
            + frame
            + b"\r\n"
        )

        last_version = version
        last_sent = time.monotonic()


@app.get("/api/stream")
def video_stream():
    return StreamingResponse(
        video_generator(),
        media_type="multipart/x-mixed-replace; boundary=frame",
        headers={
            "Cache-Control": "no-cache, no-store, must-revalidate",
            "Pragma": "no-cache",
            "X-Accel-Buffering": "no",
        },
    )


@app.get("/")
def home():
    return {
        "name": "BIRDSAFE AI",
        "message": "Backend API is running",
    }
