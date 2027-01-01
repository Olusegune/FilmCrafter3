"""The shared set code (worldlock), under the name the rest of the engine uses. The code is in `setkit/worldlock.py`."""
import sys

from .setkit import worldlock as _shared

if __name__ == "__main__":
    sys.exit(_shared.main(sys.argv[1:]))
sys.modules[__name__] = _shared
