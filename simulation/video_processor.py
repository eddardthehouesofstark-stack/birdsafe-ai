import cv2
from ai.bird_detector import BirdDetector
from ai.bird_tracker import BirdTracker


class VideoProcessor:
    def __init__(self):
        self.detector = BirdDetector()
        self.tracker = BirdTracker()

    def process(self, video_source=0):
        cap = cv2.VideoCapture(video_source)

        if not cap.isOpened():
            raise RuntimeError("Cannot open video source")

        while True:
            success, frame = cap.read()

            if not success:
                break

            birds = self.detector.detect(frame)
            tracked_birds = self.tracker.update(birds)

            for bird in tracked_birds:
                x1, y1, x2, y2 = map(int, bird["bbox"])

                cv2.rectangle(
                    frame, (x1, y1), (x2, y2),
                    (0, 255, 0), 2
                )

                cv2.putText(
                    frame,
                    f"Bird ID: {bird['id']}",
                    (x1, y1 - 10),
                    cv2.FONT_HERSHEY_SIMPLEX,
                    0.6, (0, 255, 0), 2
                )

            cv2.imshow("BIRDSAFE AI - Bird Tracking", frame)

            if cv2.waitKey(1) & 0xFF == ord("q"):
                break

        cap.release()
        cv2.destroyAllWindows()