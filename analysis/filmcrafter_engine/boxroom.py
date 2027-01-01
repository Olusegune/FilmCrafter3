"""The shared set code (boxroom), under the name the rest of the engine uses. The code is in `setkit/boxroom.py`."""
import sys

from .setkit import boxroom as _shared
sys.modules[__name__] = _shared
