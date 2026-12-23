import numpy as np
import supervision as sv
from trackers import ByteTrackTracker


class BirdTracker:
    def __init__(self):
        self.tracker = ByteTrackTracker(
            track_activation_threshold=0.25,
            minimum_consecutive_frames=1
        )

    def update(self, detections):
        if not detections:
            return []

        boxes = np.array(
            [bird["bbox"] for bird in detections],
            dtype=np.float32
        )

        scores = np.array(
            [bird["confidence"] for bird in detections],
            dtype=np.float32
        )

        detection_data = sv.Detections(
            xyxy=boxes,
            confidence=scores,
            class_id=np.zeros(len(boxes), dtype=int)
        )

        tracked = self.tracker.update(detection_data)

        if tracked.tracker_id is None:
            return []

        return [
            {
                "id": int(tracker_id),
                "bbox": box.tolist()
            }
            for box, tracker_id in zip(
                tracked.xyxy,
                tracked.tracker_id
            )
            if tracker_id is not None and tracker_id >= 0
        ]