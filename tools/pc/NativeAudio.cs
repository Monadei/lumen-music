using System;
using System.IO;
using System.Runtime.InteropServices;

internal static class NativeAudio
{
    private const string Dll = "LumenAudio.dll";

    [DllImport(Dll, CharSet = CharSet.Unicode, CallingConvention = CallingConvention.Cdecl)]
    internal static extern int lumen_audio_init();

    [DllImport(Dll, CharSet = CharSet.Unicode, CallingConvention = CallingConvention.Cdecl)]
    internal static extern int lumen_audio_play_file(string path);

    [DllImport(Dll, CallingConvention = CallingConvention.Cdecl)]
    internal static extern void lumen_audio_stop();

    [DllImport(Dll, CallingConvention = CallingConvention.Cdecl)]
    internal static extern void lumen_audio_pause();

    [DllImport(Dll, CallingConvention = CallingConvention.Cdecl)]
    internal static extern void lumen_audio_resume();

    [DllImport(Dll, CallingConvention = CallingConvention.Cdecl)]
    internal static extern void lumen_audio_seek(double seconds);

    [DllImport(Dll, CallingConvention = CallingConvention.Cdecl)]
    internal static extern double lumen_audio_position();

    [DllImport(Dll, CallingConvention = CallingConvention.Cdecl)]
    internal static extern double lumen_audio_duration();

    [DllImport(Dll, CallingConvention = CallingConvention.Cdecl)]
    internal static extern int lumen_audio_state();

    [DllImport(Dll, CallingConvention = CallingConvention.Cdecl)]
    internal static extern void lumen_audio_set_volume(float volume);

    [DllImport(Dll, CallingConvention = CallingConvention.Cdecl)]
    internal static extern void lumen_audio_shutdown();
}

/// <summary>
/// COM-visible bridge for WebView2. The web UI stays in JavaScript;
/// only the real-time audio output path crosses into native code.
/// </summary>
[ComVisible(true)]
[ClassInterface(ClassInterfaceType.AutoDual)]
public sealed class LumenAudioHost
{
    public int Init()
    {
        try { return NativeAudio.lumen_audio_init(); }
        catch (Exception) { return -1; }
    }

    public int Play(string relativePath)
    {
        try
        {
            string root = Path.GetFullPath(LumenNative.WwwRoot ?? string.Empty);
            string full = Path.GetFullPath(Path.Combine(root, relativePath ?? string.Empty));
            if (!full.StartsWith(root, StringComparison.OrdinalIgnoreCase) || !File.Exists(full))
            {
                return -2;
            }
            return NativeAudio.lumen_audio_play_file(full);
        }
        catch (Exception)
        {
            return -1;
        }
    }

    public void Pause()
    {
        try { NativeAudio.lumen_audio_pause(); } catch (Exception) { }
    }

    public void Resume()
    {
        try { NativeAudio.lumen_audio_resume(); } catch (Exception) { }
    }

    public void Stop()
    {
        try { NativeAudio.lumen_audio_stop(); } catch (Exception) { }
    }

    public void Seek(double seconds)
    {
        try { NativeAudio.lumen_audio_seek(seconds); } catch (Exception) { }
    }

    public double Position()
    {
        try { return NativeAudio.lumen_audio_position(); } catch (Exception) { return 0; }
    }

    public double Duration()
    {
        try { return NativeAudio.lumen_audio_duration(); } catch (Exception) { return 0; }
    }

    public int State()
    {
        try { return NativeAudio.lumen_audio_state(); } catch (Exception) { return -1; }
    }

    public void SetVolume(double volume)
    {
        try { NativeAudio.lumen_audio_set_volume((float)volume); } catch (Exception) { }
    }

    public void Shutdown()
    {
        try { NativeAudio.lumen_audio_shutdown(); } catch (Exception) { }
    }
}
