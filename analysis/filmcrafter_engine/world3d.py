"""The shared set code (world3d), under the name the rest of the engine uses. The code is in `setkit/world3d.py`."""
import sys

from .setkit import world3d as _shared
sys.modules[__name__] = _shared
