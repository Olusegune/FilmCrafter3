"""The shared set code (worldmath), under the name the rest of the engine uses. The code is in `setkit/worldmath.py`."""
import sys

from .setkit import worldmath as _shared
sys.modules[__name__] = _shared
