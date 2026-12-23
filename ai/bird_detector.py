from ultralytics import YOLO


class BirdDetector:
    def __init__(self):
        self.model = YOLO("yolo11n.pt")

    def detect(self, frame):
        results = self.model(frame, verbose=False)

        birds = []

        for result in results:
            for box in result.boxes:
                if int(box.cls[0]) == 14:
                    x1, y1, x2, y2 = map(int, box.xyxy[0])
                    birds.append({
                        "bbox": (x1, y1, x2, y2),
                        "confidence": float(box.conf[0])
                    })

        return birds