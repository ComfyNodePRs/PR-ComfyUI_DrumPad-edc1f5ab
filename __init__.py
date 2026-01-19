"""
ComfyUI MIDI Drum Pad
A professional 16-pad drum machine node with realistic UI,
multiple kits, sequence mode, and custom sound assignment.
"""

from .drum_pad_node import NODE_CLASS_MAPPINGS, NODE_DISPLAY_NAME_MAPPINGS

try:
    from .server_routes import setup_routes
    setup_routes()
except Exception as e:
    print(f"[DrumPad] Warning: Could not setup routes: {e}")

WEB_DIRECTORY = "./js"

__all__ = [
    "NODE_CLASS_MAPPINGS",
    "NODE_DISPLAY_NAME_MAPPINGS",
    "WEB_DIRECTORY"
]
