"""
Configuration manager for DrumPad node.
Handles persistent pad-to-sound mappings and kit definitions.
"""

import json
import os
import threading
from .audio_utils import get_ext_dir


DEFAULT_KITS = {
    "90s MPC": {
        0: "Kick 1.wav",
        1: "Snare 1.wav",
        2: "Hats 1.wav",
        3: "Hats 2.wav",
        4: "Perc 1.wav",
        5: "Perc 2.wav",
        6: "Perc 3.wav",
        7: "Snare 2.wav",
        8: "Snare 3.wav",
        9: "Perc 4.wav",
        10: "Perc 5.wav",
        11: "Perc 6.wav",
        12: "Hats 3.wav",
        13: "Hats 4.wav",
        14: "Bass 1.wav",
        15: "FX 1.wav"
    }
}

PAD_LABELS = {
    "90s MPC": ["KICK", "SNARE", "HAT 1", "HAT 2", "PERC 1", "PERC 2", "PERC 3", "SNARE 2",
               "RIM/SN", "PERC 4", "PERC 5", "PERC 6", "HAT 3", "HAT 4", "BASS", "FX"],
}


class ConfigManager:
    """Manages pad-to-sound mappings with persistence."""

    _instance = None
    _lock = threading.Lock()

    def __new__(cls):
        """Thread-safe singleton pattern for shared config access."""
        with cls._lock:
            if cls._instance is None:
                cls._instance = super().__new__(cls)
                cls._instance._initialized = False
        return cls._instance

    def __init__(self):
        if self._initialized:
            return

        self.config_path = os.path.join(get_ext_dir(), "pad_config.json")
        self.config = self._load_config()
        self._initialized = True

    def _load_config(self):
        """Load config from JSON file."""
        default_config = {
            "custom_mappings": {},
            "pad_volumes": {},
            "master_volume": 0.8,
            "current_kit": "90s MPC",
            "bpm": 120
        }

        if os.path.exists(self.config_path):
            try:
                with open(self.config_path, "r", encoding="utf-8") as f:
                    loaded = json.load(f)
                    for key in default_config:
                        if key not in loaded:
                            loaded[key] = default_config[key]
                    return loaded
            except Exception as e:
                print(f"[DrumPad] Error loading config: {e}")

        return default_config

    def save_config(self):
        """Persist config to JSON file (thread-safe)."""
        try:
            with self._lock:
                with open(self.config_path, "w", encoding="utf-8") as f:
                    json.dump(self.config, f, indent=2)
        except Exception as e:
            print(f"[DrumPad] Error saving config: {e}")

    def get_pad_sound(self, pad_index, kit=None):
        """
        Get sound file path for a pad.

        Args:
            pad_index: Pad index (0-15)
            kit: Kit name (default: current kit)

        Returns:
            str: Full path to sound file, or None
        """
        if kit is None:
            kit = self.config.get("current_kit", "90s MPC")

        custom_key = f"{kit}_{pad_index}"
        if custom_key in self.config.get("custom_mappings", {}):
            custom_path = self.config["custom_mappings"][custom_key]
            if os.path.exists(custom_path):
                return custom_path

        new_structure_path = self._get_sound_from_new_structure(pad_index, kit)
        if new_structure_path:
            return new_structure_path
        sounds_dir = get_ext_dir("sounds")
        kit_path = os.path.join(sounds_dir, kit)
        if os.path.exists(kit_path):
            try:
                files = [f for f in sorted(os.listdir(kit_path)) 
                        if f.lower().endswith(('.wav', '.mp3', '.ogg', '.flac')) and os.path.isfile(os.path.join(kit_path, f))]
                
                if files:
                    file_name = files[pad_index % len(files)]
                    return os.path.join(kit_path, file_name)
            except Exception:
                pass
        if kit in DEFAULT_KITS:
            kit_data = DEFAULT_KITS[kit]
            mapped_idx = pad_index % 16
            if mapped_idx in kit_data:
                sound_file = kit_data[mapped_idx]
                default_path = os.path.join(get_ext_dir(), "sounds", kit, sound_file)
                if os.path.exists(default_path):
                    return default_path

        return None

    def _get_sound_from_new_structure(self, pad_index, kit):
        """
        Get sound from new folder structure (sounds/KIT/kicks/, etc.)
        """
        sounds_dir = get_ext_dir("sounds")
        
        mappings = {
            0: ("Kick", 0),
            1: ("Snare", 0),
            2: ("Hats", 0),
            3: ("Hats", 1),
            4: ("Perc", 0),
            5: ("Perc", 1),
            6: ("Perc", 2),
            7: ("Snare", 1),
            8: ("Snare", 2),
            9: ("Perc", 3),
            10: ("Perc", 4),
            11: ("Perc", 5),
            12: ("Hats", 2),
            13: ("Hats", 3),
            14: ("Bass", 0),
            15: ("Accents & FX", 0),
        }
        
        mapped_idx = pad_index % 16
        
        if mapped_idx not in mappings:
            return None
        
        folder, file_index = mappings[mapped_idx]
        folder_path = os.path.join(sounds_dir, kit, folder)
        
        if not os.path.exists(folder_path):
            return None
        
        try:
            files = [f for f in sorted(os.listdir(folder_path))
                    if f.lower().endswith(('.wav', '.mp3', '.ogg', '.flac'))]
            if files:
                actual_index = file_index % len(files) if files else 0
                return os.path.join(folder_path, files[actual_index])
        except OSError as e:
            print(f"[DrumPad] Error reading sounds folder {folder_path}: {e}")
        
        return None

    def set_custom_sound(self, pad_index, file_path, kit=None):
        """
        Set custom sound for a pad.

        Args:
            pad_index: Pad index (0-15)
            file_path: Path to sound file
            kit: Kit name (default: current kit)
        """
        if kit is None:
            kit = self.config.get("current_kit", "90s MPC")

        key = f"{kit}_{pad_index}"
        if "custom_mappings" not in self.config:
            self.config["custom_mappings"] = {}

        self.config["custom_mappings"][key] = file_path
        self.save_config()

    def clear_custom_sound(self, pad_index, kit=None):
        """Clear custom sound for a pad, reverting to default."""
        if kit is None:
            kit = self.config.get("current_kit", "90s MPC")

        key = f"{kit}_{pad_index}"
        if key in self.config.get("custom_mappings", {}):
            del self.config["custom_mappings"][key]
            self.save_config()

    def get_pad_volume(self, pad_index):
        """Get volume for a pad (0.0-1.0)."""
        return self.config.get("pad_volumes", {}).get(str(pad_index), 1.0)

    def set_pad_volume(self, pad_index, volume):
        """Set volume for a pad."""
        if "pad_volumes" not in self.config:
            self.config["pad_volumes"] = {}
        self.config["pad_volumes"][str(pad_index)] = max(0.0, min(1.0, volume))
        self.save_config()

    def get_master_volume(self):
        """Get master volume."""
        return self.config.get("master_volume", 0.8)

    def set_master_volume(self, volume):
        """Set master volume."""
        self.config["master_volume"] = max(0.0, min(1.0, volume))
        self.save_config()

    def get_current_kit(self):
        """Get current kit name."""
        return self.config.get("current_kit", "90s MPC")

    def set_current_kit(self, kit):
        """Set current kit."""
        # Check if the kit exists in the available kits (from filesystem)
        if kit in self.get_available_kits():
            self.config["current_kit"] = kit
            self.save_config()

    def get_bpm(self):
        """Get BPM setting."""
        return self.config.get("bpm", 120)

    def set_bpm(self, bpm):
        """Set BPM."""
        self.config["bpm"] = max(40, min(240, int(bpm)))
        self.save_config()

    def get_available_kits(self):
        """Get list of available kit names from sounds directory."""
        sounds_dir = get_ext_dir("sounds")
        kits = []
        if os.path.exists(sounds_dir):
            for d in sorted(os.listdir(sounds_dir)):
                if os.path.isdir(os.path.join(sounds_dir, d)):
                    kits.append(d)
        
        if not kits:
            kits = ["90s MPC"]
        return kits

    def get_kit_sounds(self, kit):
        """
        Get all sound paths for a kit.

        Returns:
            dict: {pad_index: {"name": label, "path": file_path, "custom": bool}}
        """
        # If the requested kit doesn't exist, fall back to a default
        if kit not in self.get_available_kits():
            kit = "90s MPC"

        sounds = {}
        labels = PAD_LABELS.get(kit, PAD_LABELS["90s MPC"])

        for i in range(64):
            custom_key = f"{kit}_{i}"
            is_custom = custom_key in self.config.get("custom_mappings", {})
            
            label_idx = i % 16
            
            path = self.get_pad_sound(i, kit)

            sounds[i] = {
                "name": labels[label_idx] if label_idx < len(labels) else f"PAD {i+1}",
                "path": path,
                "custom": is_custom,
                "volume": self.get_pad_volume(i)
            }

        return sounds

    def get_full_config(self):
        """Get full configuration for frontend."""
        return {
            "kits": self.get_available_kits(),
            "current_kit": self.get_current_kit(),
            "master_volume": self.get_master_volume(),
            "bpm": self.get_bpm(),
            "pad_labels": PAD_LABELS,
        }
