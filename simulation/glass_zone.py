class GlassZone:
    def __init__(self, x1, y1, x2, y2):
        self.bounds = (x1, y1, x2, y2)

    def contains(self, x, y):
        x1, y1, x2, y2 = self.bounds
        return x1 <= x <= x2 and y1 <= y <= y2