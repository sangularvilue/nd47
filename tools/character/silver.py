"""Calibrate the shared curve and projected pigment signal for graying hair."""
import numpy as np


def silver_tint(tint, gray):
    """Limit bright tufts progressively as silver replaces dark pigment.

    A neutral lock stays neutral. At full gray, the original [0.23, 3.5]
    multiplier becomes approximately [0.49, 1.61]. Compress the bright
    side more to keep the silver ramp inside the reflectance range.
    """
    if gray == 0:
        return tint
    exponent = np.where(tint > 1, 0.38, 0.48)
    return np.power(tint, 1 + (exponent - 1) * (gray / 100)).astype(tint.dtype)


def pigment_gain(gray):
    """Partially restore fine contrast after compressing the pigment range."""
    return 1 + 0.765 * max(0, gray - 25) / 75
