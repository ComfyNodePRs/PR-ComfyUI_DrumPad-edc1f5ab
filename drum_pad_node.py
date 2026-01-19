"""
Drum Pad Node for ComfyUI.
A 16-pad drum machine with multiple kits, sequence mode, and audio output.
"""

import json
import os
import torch
from .audio_utils import (
    get_audio,
    get_silence,
    mix_audio_tensors,
    apply_volume
)
from .config_manager import ConfigManager


class DrumPadNode:
    """
    Drum Pad - 16-pad drum machine with sequence mode.

    Features:
    - 4x4 pad grid with realistic UI
    - Default kit: 90s MPC
    - Custom sound assignment per pad
    - Single, Sequence, and Simultaneous playback modes
    - Audio tensor output for ComfyUI audio pipeline
    - File path output for downstream nodes

    Outputs:
    - audio: AUDIO tensor {"waveform": tensor, "sample_rate": int}
    - file_path: STRING path to the primary sound file
    - filename: STRING user's custom filename (without extension, for SaveAudio)
    """

    def __init__(self):
        self.config = ConfigManager()

    @classmethod
    def INPUT_TYPES(cls):
        return {
            "required": {
                "pad_state": ("STRING", {"default": "{}", "multiline": True}),
            },
            "hidden": {}
        }

    RETURN_TYPES = ("AUDIO", "STRING")
    RETURN_NAMES = ("audio", "filename")
    FUNCTION = "execute"
    CATEGORY = "audio"
    OUTPUT_NODE = True  # Output node - triggers execution from UI

    @classmethod
    def IS_CHANGED(cls, **kwargs):
        """Always re-execute when triggered."""
        return float("NaN")

    def execute(self, pad_state="{}"):
        """
        Process pad state and return audio tensor + file path.
        """
        try:
            state = json.loads(pad_state) if pad_state else {}
        except json.JSONDecodeError:
            state = {}

        selected_pads = state.get("selected_pads", [])
        sequence = state.get("sequence", [])

        # Use config kit if not in state, or default to 90s MPC
        kit = state.get("kit", self.config.get_current_kit())

        mode = state.get("mode", "single")
        bpm = float(state.get("bpm", 120))
        swing = float(state.get("swing", 0.5))  # 0.5 = straight, 0 or 1 = max swing
        master_vol = float(state.get("master_volume", self.config.get_master_volume()))
        pad_volumes = state.get("volumes", {})

        # Get user's custom filename (strip extension if present)
        user_filename = state.get("filename", "my_beat")
        if user_filename and "." in user_filename:
            user_filename = user_filename.rsplit(".", 1)[0]

        if mode == "sequence" or (sequence and mode != "single" and mode != "simultaneous"):
            
            if not sequence:
                return (get_silence(), user_filename)

            steps_per_beat = 4
            ms_per_beat = 60000 / bpm
            ms_per_step = ms_per_beat / steps_per_beat
            
            max_step = max((note.get("step", 0) for note in sequence), default=15)
            total_steps = max(16, max_step + 1)
            total_steps = ((total_steps + 15) // 16) * 16
            
            sample_rate = 44100
            samples_per_step = int(sample_rate * ms_per_step / 1000)
            total_samples = total_steps * samples_per_step
            
            total_samples += sample_rate * 2
            
            output_tensor = torch.zeros((1, 2, total_samples), dtype=torch.float32)
            
            sound_cache = {}
            
            for note in sequence:
                step = note.get("step", 0)
                pad_idx = note.get("pad", 0)
                
                if pad_idx not in sound_cache:
                    sound_path = self.config.get_pad_sound(pad_idx, kit)
                    if sound_path:
                        try:
                            audio = get_audio(sound_path)
                            p_vol = pad_volumes.get(str(pad_idx), self.config.get_pad_volume(pad_idx))
                            if p_vol != 1.0:
                                audio = apply_volume(audio, p_vol)
                            sound_cache[pad_idx] = audio
                        except Exception as e:
                            print(f"[DrumPad] Error loading pad {pad_idx}: {e}")
                            sound_cache[pad_idx] = None
                    else:
                        sound_cache[pad_idx] = None

                audio_chunk = sound_cache[pad_idx]
                if audio_chunk:
                    swing_offset = 0
                    if step % 2 == 1:
                        swing_amount = (swing - 0.5) * 2
                        swing_offset = int(swing_amount * samples_per_step * 0.5)

                    start_sample = max(0, step * samples_per_step + swing_offset)
                    waveform = audio_chunk["waveform"]
                    wf_samples = waveform.shape[2]

                    end_sample = start_sample + wf_samples
                    if end_sample > total_samples:
                        valid_length = total_samples - start_sample
                        output_tensor[:, :, start_sample:] += waveform[:, :, :valid_length]
                    else:
                        output_tensor[:, :, start_sample:end_sample] += waveform

            max_val = torch.max(torch.abs(output_tensor))
            if max_val > 0:
                if max_val > 1.0:
                    output_tensor = torch.tanh(output_tensor)
                
                output_tensor = output_tensor * master_vol
            
            return ({"waveform": output_tensor, "sample_rate": sample_rate}, user_filename)


        if not selected_pads:
            return (get_silence(), user_filename)

        audio_list = []

        for i, pad_index in enumerate(selected_pads):
            sound_path = self.config.get_pad_sound(pad_index, kit)

            if sound_path:
                try:
                    audio = get_audio(sound_path)
                    pad_vol = pad_volumes.get(str(pad_index), self.config.get_pad_volume(pad_index))
                    final_vol = pad_vol * master_vol

                    if final_vol != 1.0:
                        audio = apply_volume(audio, final_vol)

                    audio_list.append(audio)
                except Exception as e:
                    print(f"[DrumPad] Error loading sound for pad {pad_index}: {e}")

        if not audio_list:
            return (get_silence(), user_filename)


        if mode == "simultaneous":
            final_audio = mix_audio_tensors(audio_list)
        else:
            final_audio = audio_list[0]

        return (final_audio, user_filename)


NODE_CLASS_MAPPINGS = {
    "DrumPad": DrumPadNode
}

NODE_DISPLAY_NAME_MAPPINGS = {
    "DrumPad": "Drum Pad"
}
