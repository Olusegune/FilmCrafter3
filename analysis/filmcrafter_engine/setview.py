"""The shared set code (setview), under the name the rest of the engine uses. The code is in `setkit/setview.py`."""
import sys

from .setkit import setview as _shared

if __name__ == "__main__":
    sys.exit(_shared.main(sys.argv[1:]))
sys.modules[__name__] = _shared
