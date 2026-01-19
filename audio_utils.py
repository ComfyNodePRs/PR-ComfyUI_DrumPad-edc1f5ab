"""
Audio utilities for DrumPad node.
Handles audio loading via FFmpeg and tensor conversion.
"""

import torch
import subprocess
import os
import shutil

def get_ext_dir(*subdirs):
    """Get extension directory path with optional subdirectories."""
    base = os.path.dirname(os.path.abspath(__file__))
    if subdirs:
        return os.path.join(base, *subdirs)
    return base

def get_ffmpeg_path():
    """Find FFmpeg executable."""
    # Check if ffmpeg is in PATH
    ffmpeg = shutil.which("ffmpeg")
    if ffmpeg:
        return ffmpeg

    # Check common locations on Windows
    common_paths = [
        "C:/ffmpeg/bin/ffmpeg.exe",
        "C:/Program Files/ffmpeg/bin/ffmpeg.exe",
        os.path.expanduser("~/ffmpeg/bin/ffmpeg.exe"),
    ]

    for path in common_paths:
        if os.path.exists(path):
            return path

    return "ffmpeg"  # Hope it's in PATH

def get_audio(file, start_time=0, duration=0, target_sr=44100):
    """
    Load audio file and convert to ComfyUI AUDIO format.

    Args:
        file: Path to audio file (wav, mp3, ogg, etc.)
        start_time: Start time in seconds
        duration: Duration in seconds (0 = full file)
        target_sr: Target sample rate

    Returns:
        dict: {"waveform": tensor(1, channels, samples), "sample_rate": int}
    """
    if not os.path.exists(file):
        raise FileNotFoundError(f"Audio file not found: {file}")

    ffmpeg_path = get_ffmpeg_path()

    args = [ffmpeg_path, "-i", file]

    if start_time > 0:
        args += ["-ss", str(start_time)]
    if duration > 0:
        args += ["-t", str(duration)]

    # Output as 32-bit float PCM, stereo, target sample rate
    args += [
        "-f", "f32le",
        "-acodec", "pcm_f32le",
        "-ac", "2",
        "-ar", str(target_sr),
        "-"
    ]

    try:
        res = subprocess.run(
            args,
            capture_output=True,
            check=True
        )

        audio = torch.frombuffer(bytearray(res.stdout), dtype=torch.float32).clone()

        # Reshape to (1, channels, samples) format
        # Data comes as interleaved stereo: L R L R L R ...
        num_samples = len(audio) // 2
        audio = audio.reshape((num_samples, 2)).transpose(0, 1).unsqueeze(0)

        return {"waveform": audio, "sample_rate": target_sr}

    except subprocess.CalledProcessError as e:
        error_msg = e.stderr.decode('utf-8', errors='ignore') if e.stderr else str(e)
        raise Exception(f"FFmpeg error loading {file}: {error_msg}")
    except Exception as e:
        raise Exception(f"Error loading audio {file}: {str(e)}")

def get_silence(duration_ms=100, sample_rate=44100):
    """
    Generate silent audio tensor.

    Args:
        duration_ms: Duration in milliseconds
        sample_rate: Sample rate

    Returns:
        dict: {"waveform": tensor, "sample_rate": int}
    """
    num_samples = int(sample_rate * duration_ms / 1000)
    silence = torch.zeros((1, 2, num_samples), dtype=torch.float32)
    return {"waveform": silence, "sample_rate": sample_rate}

def mix_audio_tensors(audio_list, normalize=True):
    """
    Mix multiple audio tensors together (for simultaneous playback).

    Args:
        audio_list: List of audio dicts {"waveform": tensor, "sample_rate": int}
        normalize: Whether to normalize to prevent clipping

    Returns:
        dict: Mixed audio
    """
    if not audio_list:
        return get_silence()

    if len(audio_list) == 1:
        return audio_list[0]

    # Use first audio's sample rate
    sample_rate = audio_list[0]["sample_rate"]

    # Find max length
    max_len = max(a["waveform"].shape[2] for a in audio_list)

    # Sum all waveforms
    mixed = torch.zeros((1, 2, max_len), dtype=torch.float32)

    for audio in audio_list:
        waveform = audio["waveform"]
        length = waveform.shape[2]
        mixed[:, :, :length] += waveform

    # Normalize to prevent clipping
    if normalize:
        max_val = torch.max(torch.abs(mixed))
        if max_val > 1.0:
            mixed = mixed / max_val

    return {"waveform": mixed, "sample_rate": sample_rate}


def apply_volume(audio, volume):
    """
    Apply volume to audio tensor.

    Args:
        audio: Audio dict
        volume: Volume multiplier (0.0 to 1.0+)

    Returns:
        dict: Audio with volume applied
    """
    waveform = audio["waveform"] * volume
    return {"waveform": waveform, "sample_rate": audio["sample_rate"]}
