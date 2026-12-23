import math


class CollisionPredictor:
    def __init__(self, glass_zone):
        self.glass_zone = glass_zone
        self.history = {}

    def predict(self, bird):
        bird_id = bird["id"]
        x1, y1, x2, y2 = bird["bbox"]

        center = ((x1 + x2) / 2, (y1 + y2) / 2)

        if bird_id not in self.history:
            self.history[bird_id] = center
            return {"risk": "LOW", "distance": None}

        previous = self.history[bird_id]
        self.history[bird_id] = center

        vx = center[0] - previous[0]
        vy = center[1] - previous[1]

        gx1, gy1, gx2, gy2 = self.glass_zone

        future_x = center[0] + vx * 5
        future_y = center[1] + vy * 5

        inside = gx1 <= future_x <= gx2 and gy1 <= future_y <= gy2

        distance = math.dist(center, (future_x, future_y))

        return {
            "risk": "HIGH" if inside else "LOW",
            "distance": round(distance, 2),
            "velocity": (vx, vy)
        }