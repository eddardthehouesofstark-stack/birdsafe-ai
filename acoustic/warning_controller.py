import time


class WarningController:
    def __init__(self, cooldown=5):
        self.cooldown = cooldown
        self.last_warning = 0

    def check_risk(self, risk):
        if risk != "HIGH":
            return False

        now = time.time()

        if now - self.last_warning >= self.cooldown:
            self.last_warning = now
            print("⚠️ COLLISION RISK! Acoustic warning triggered.")
            return True

        return False