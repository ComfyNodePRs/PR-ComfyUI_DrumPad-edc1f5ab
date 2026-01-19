"""
HTTP API routes for DrumPad node.
Handles configuration, file management, and sound operations.
"""

import os
from aiohttp import web

from .audio_utils import get_ext_dir
from .config_manager import ConfigManager


AUDIO_EXTENSIONS = {'.wav', '.mp3', '.ogg', '.flac', '.m4a', '.aac'}
MAX_UPLOAD_SIZE = 50 * 1024 * 1024
MAX_PAD_INDEX = 63


def setup_routes():
    """Register HTTP routes with ComfyUI server."""
    try:
        import server
        routes = server.PromptServer.instance.routes
    except Exception as e:
        print(f"[DrumPad] Could not get server routes: {e}")
        return

    config_manager = ConfigManager()

    # ========================================
    # Configuration Routes
    # ========================================

    @routes.get("/drumpad/config")
    async def get_config(request):
        """Get full configuration."""
        try:
            return web.json_response(config_manager.get_full_config())
        except Exception as e:
            return web.json_response({"error": str(e)}, status=500)

    @routes.post("/drumpad/config")
    async def save_config(request):
        """Save configuration."""
        try:
            data = await request.json()

            if "current_kit" in data:
                config_manager.set_current_kit(data["current_kit"])
            if "master_volume" in data:
                config_manager.set_master_volume(data["master_volume"])
            if "bpm" in data:
                config_manager.set_bpm(data["bpm"])
            if "pad_volumes" in data and isinstance(data["pad_volumes"], list):
                for i, vol in enumerate(data["pad_volumes"]):
                    if i < 16:
                        config_manager.set_pad_volume(i, vol)

            return web.json_response({"status": "ok"})
        except Exception as e:
            return web.json_response({"error": str(e)}, status=500)

    @routes.get("/drumpad/kits")
    async def get_kits(request):
        """List available drum kits."""
        try:
            kits = config_manager.get_available_kits()
            return web.json_response({"kits": kits})
        except Exception as e:
            return web.json_response({"error": str(e)}, status=500)

    @routes.get("/drumpad/kit/{kit}")
    async def get_kit_sounds(request):
        """Get all sounds for a kit."""
        try:
            kit = request.match_info["kit"]

            available_kits = config_manager.get_available_kits()
            if kit not in available_kits:
                return web.json_response(
                    {"error": f"Invalid kit: {kit}"},
                    status=400
                )

            sounds = config_manager.get_kit_sounds(kit)
            return web.json_response({"kit": kit, "sounds": sounds})
        except Exception as e:
            return web.json_response({"error": str(e)}, status=500)

    @routes.post("/drumpad/assign")
    async def assign_sound(request):
        """Assign custom sound to a pad."""
        try:
            data = await request.json()
            pad_index = int(data["pad_index"])
            file_path = data["file_path"]
            kit = data.get("kit")

            if not (0 <= pad_index <= MAX_PAD_INDEX):
                return web.json_response(
                    {"error": f"Invalid pad index: {pad_index}. Must be 0-{MAX_PAD_INDEX}"},
                    status=400
                )

            if not os.path.exists(file_path):
                return web.json_response(
                    {"error": f"File not found: {file_path}"},
                    status=400
                )

            config_manager.set_custom_sound(pad_index, file_path, kit)
            return web.json_response({"status": "ok"})
        except Exception as e:
            return web.json_response({"error": str(e)}, status=500)

    @routes.post("/drumpad/clear")
    async def clear_custom_sound(request):
        """Clear custom sound assignment for a pad."""
        try:
            data = await request.json()
            pad_index = int(data["pad_index"])
            kit = data.get("kit")

            if not (0 <= pad_index <= MAX_PAD_INDEX):
                return web.json_response(
                    {"error": f"Invalid pad index: {pad_index}. Must be 0-{MAX_PAD_INDEX}"},
                    status=400
                )

            config_manager.clear_custom_sound(pad_index, kit)
            return web.json_response({"status": "ok"})
        except Exception as e:
            return web.json_response({"error": str(e)}, status=500)

    @routes.post("/drumpad/volume")
    async def set_volume(request):
        """Set pad or master volume."""
        try:
            data = await request.json()

            if "master" in data:
                config_manager.set_master_volume(data["master"])
            if "pad_index" in data and "volume" in data:
                config_manager.set_pad_volume(data["pad_index"], data["volume"])

            return web.json_response({"status": "ok"})
        except Exception as e:
            return web.json_response({"error": str(e)}, status=500)

    @routes.post("/drumpad/upload")
    async def upload_sound(request):
        """Upload custom sound file."""
        try:
            reader = await request.multipart()
            field = await reader.next()

            if field is None:
                return web.json_response({"error": "No file provided"}, status=400)

            filename = field.filename
            if not filename:
                return web.json_response({"error": "No filename"}, status=400)

            # Validate extension
            ext = os.path.splitext(filename)[1].lower()
            if ext not in AUDIO_EXTENSIONS:
                return web.json_response(
                    {"error": f"Unsupported format: {ext}. Supported: {', '.join(AUDIO_EXTENSIONS)}"},
                    status=400
                )

            user_sounds_dir = get_ext_dir("user_sounds")
            os.makedirs(user_sounds_dir, exist_ok=True)

            file_path = os.path.join(user_sounds_dir, filename)

            base, ext = os.path.splitext(filename)
            counter = 1
            while os.path.exists(file_path):
                file_path = os.path.join(user_sounds_dir, f"{base}_{counter}{ext}")
                counter += 1

            # Write file with size limit
            total_size = 0
            with open(file_path, 'wb') as f:
                while True:
                    chunk = await field.read_chunk()
                    if not chunk:
                        break
                    total_size += len(chunk)
                    if total_size > MAX_UPLOAD_SIZE:
                        f.close()
                        os.remove(file_path)
                        return web.json_response(
                            {"error": f"File too large. Max size: {MAX_UPLOAD_SIZE // (1024*1024)}MB"},
                            status=400
                        )
                    f.write(chunk)

            return web.json_response({
                "status": "ok",
                "path": file_path,
                "filename": os.path.basename(file_path)
            })
        except Exception as e:
            return web.json_response({"error": str(e)}, status=500)

    @routes.get("/drumpad/user_sounds")
    async def list_user_sounds(request):
        """List user uploaded sounds."""
        try:
            user_sounds_dir = get_ext_dir("user_sounds")
            sounds = []

            if os.path.exists(user_sounds_dir):
                for f in sorted(os.listdir(user_sounds_dir)):
                    ext = os.path.splitext(f)[1].lower()
                    if ext in AUDIO_EXTENSIONS:
                        sounds.append({
                            "name": f,
                            "path": os.path.join(user_sounds_dir, f)
                        })

            return web.json_response({"sounds": sounds})
        except Exception as e:
            return web.json_response({"error": str(e)}, status=500)

    @routes.delete("/drumpad/user_sounds/{filename}")
    async def delete_user_sound(request):
        """Delete a user uploaded sound."""
        try:
            filename = request.match_info["filename"]
            user_sounds_dir = get_ext_dir("user_sounds")
            file_path = os.path.join(user_sounds_dir, filename)

            if not os.path.abspath(file_path).startswith(os.path.abspath(user_sounds_dir)):
                return web.json_response({"error": "Invalid path"}, status=400)

            if os.path.exists(file_path):
                os.remove(file_path)
                return web.json_response({"status": "ok"})
            else:
                return web.json_response({"error": "File not found"}, status=404)
        except Exception as e:
            return web.json_response({"error": str(e)}, status=500)

    @routes.get("/drumpad/default_sounds/{kit}")
    async def list_default_sounds(request):
        """List default sounds for a kit."""
        try:
            kit = request.match_info["kit"]

            available_kits = config_manager.get_available_kits()
            if kit not in available_kits:
                return web.json_response(
                    {"error": f"Invalid kit: {kit}"},
                    status=400
                )

            sounds_dir = get_ext_dir("sounds", kit)
            sounds = []

            if os.path.exists(sounds_dir):
                for f in sorted(os.listdir(sounds_dir)):
                    ext = os.path.splitext(f)[1].lower()
                    if ext in AUDIO_EXTENSIONS:
                        sounds.append({
                            "name": f,
                            "path": os.path.join(sounds_dir, f)
                        })

            return web.json_response({"kit": kit, "sounds": sounds})
        except Exception as e:
            return web.json_response({"error": str(e)}, status=500)

    @routes.get("/drumpad/library")
    async def list_library_sounds(request):
        """List all sounds from sounds/ directory organized by folder (recursive)."""
        try:
            sounds_dir = get_ext_dir("sounds")
            library = {}

            def scan_folder(folder_path, category_name):
                """Recursively scan folder for audio files."""
                sounds = []
                if not os.path.exists(folder_path):
                    return sounds

                for item in sorted(os.listdir(folder_path)):
                    item_path = os.path.join(folder_path, item)
                    if os.path.isdir(item_path):
                        # Recurse into subdirectory with combined category name
                        sub_category = f"{category_name}/{item}" if category_name else item
                        sub_sounds = scan_folder(item_path, sub_category)
                        if sub_sounds:
                            if sub_category not in library:
                                library[sub_category] = []
                            library[sub_category].extend(sub_sounds)
                    else:
                        ext = os.path.splitext(item)[1].lower()
                        if ext in AUDIO_EXTENSIONS:
                            sounds.append({
                                "name": item,
                                "path": item_path
                            })
                return sounds

            if os.path.exists(sounds_dir):
                for folder in sorted(os.listdir(sounds_dir)):
                    folder_path = os.path.join(sounds_dir, folder)
                    if os.path.isdir(folder_path):
                        scan_folder(folder_path, folder)

            return web.json_response({"library": library})
        except Exception as e:
            return web.json_response({"error": str(e)}, status=500)

    @routes.get("/drumpad/sound")
    async def get_sound_file(request):
        """Serve a sound file for Web Audio playback."""
        try:
            file_path = request.query.get("path")
            if not file_path:
                return web.json_response({"error": "No path provided"}, status=400)

            ext_dir = os.path.abspath(get_ext_dir())

            # If path is relative, resolve it relative to extension directory
            if not os.path.isabs(file_path):
                abs_path = os.path.abspath(os.path.join(ext_dir, file_path))
            else:
                abs_path = os.path.abspath(file_path)

            if not abs_path.startswith(ext_dir):
                print(f"[DrumPad] Security Block: {abs_path} does not start with {ext_dir}")
                return web.json_response({"error": "Invalid path"}, status=400)

            if not os.path.exists(abs_path):
                return web.json_response({"error": "File not found"}, status=404)

            ext = os.path.splitext(abs_path)[1].lower()
            if ext not in AUDIO_EXTENSIONS:
                return web.json_response({"error": "Invalid file type"}, status=400)

            content_types = {
                '.wav': 'audio/wav',
                '.mp3': 'audio/mpeg',
                '.ogg': 'audio/ogg',
                '.flac': 'audio/flac',
                '.m4a': 'audio/mp4',
                '.aac': 'audio/aac'
            }
            content_type = content_types.get(ext, 'application/octet-stream')

            return web.FileResponse(abs_path, headers={
                'Content-Type': content_type,
                'Cache-Control': 'public, max-age=3600'
            })
        except Exception as e:
            return web.json_response({"error": str(e)}, status=500)

    print("[DrumPad] HTTP routes registered successfully")
