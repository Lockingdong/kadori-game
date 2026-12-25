"""Cuts the recordings in source/ into what the game plays.

    python3 assets/audio/cut.py

Needs numpy and ffmpeg. Where every recording comes from: docs/sound-sources.md.
Loops go to one file each, the short sounds share effects.mp3, with their
places in game/src/clips.json: where each starts and how long it is, in
seconds.
"""
import json
import subprocess
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
SOURCE = HERE / 'source'
OUT = HERE.parents[1] / 'game/public/assets'
TABLE = HERE.parents[1] / 'game/src/clips.json'
RATE = 44100
# Repeated on both sides of a loop, so that whatever an encoder adds at the
# ends stays outside of it.
MARGIN = 0.25
JOIN = 1.5
QUIET = 0.3


def read(path, start, length, filters=''):
    command = ['ffmpeg', '-v', 'error', '-ss', str(start), '-t', str(length), '-i', str(SOURCE / path), '-ac', '1', '-ar', str(RATE)]
    if filters:
        command += ['-af', filters]
    raw = subprocess.run(command + ['-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).astype(np.float64)


def write(name, sound, rate):
    print(f'{name}: {len(sound) / RATE:.1f} s, peak {abs(sound).max():.2f}, rms {20 * np.log10(np.sqrt((sound ** 2).mean())):.1f} dB')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(RATE), '-ac', '1', '-i', '-', '-map_metadata', '-1',
                    '-fflags', '+bitexact', '-c:a', 'libmp3lame', '-b:a', rate, str(OUT / f'{name}.mp3')],
                   input=np.clip(sound, -0.98, 0.98).astype(np.float32).tobytes(), check=True)


loops = {}


def loop(name, path, start, length, filters, rate='56k', speed=1.0):
    """The end is laid over the beginning, so it goes round without a seam."""
    if speed != 1:
        filters += f',asetrate={round(RATE * speed)},aresample={RATE}'
    join = round(JOIN * RATE)
    whole = read(path, start, (length + JOIN + 0.2) * speed, f'aresample={RATE},{filters}')
    count = round(length * RATE)
    body = whole[:count].copy()
    t = np.linspace(0, np.pi / 2, join)
    body[:join] = body[:join] * np.sin(t) + whole[count:count + join] * np.cos(t)
    body *= 0.1 / np.sqrt((body ** 2).mean())
    # Whatever sticks out is held back, so that all of them can be set by one level.
    body = np.tanh(body / 0.8) * 0.8
    margin = round(MARGIN * RATE)
    loops[name] = [MARGIN, length]
    write(name, np.concatenate([body[-margin:], body, body[:margin]]), rate)


def clip(path, start, length, filters='highpass=70', peak=0.8, out=0.06, into=0.004):
    sound = read(path, start, length, filters)
    a, b = round(into * RATE), round(min(out, length / 2) * RATE)
    sound[:a] *= np.linspace(0, 1, a)
    sound[-b:] *= np.linspace(1, 0, b) ** 2
    return sound * peak / abs(sound).max()


loop('frogs', '0997/0997.ogg', 40, 16, 'highpass=650,highpass=650')
loop('insects', '1470/1470.ogg', 0.3, 16, 'highpass=6000,highpass=6000', speed=0.58)
loop('leaves', '0904/0904.ogg', 82, 20, 'highpass=450,lowpass=7000')
loop('wind', '1051/1051.ogg', 82, 20, 'highpass=60,lowpass=2200')
loop('birds', '3575/3575.ogg', 22, 20, 'highpass=1700,highpass=1700')
loop('swing', '1094/1094.ogg', 9.6, 8, 'highpass=250,highpass=250')
loop('truck', '2149/2149.ogg', 31, 18, 'highpass=45')

METAL = 'wood-metal/x/'
clips = {}
for i, at in enumerate([13.95, 14.52, 16.91, 23.98, 25.10, 26.24, 29.15, 30.85]):
    clips[f'stone{i}'] = clip('1318/1318.ogg', at - 0.03, 0.36, out=0.2)
for i, at in enumerate([10.51, 15.97, 20.35, 21.31, 23.12, 25.82]):
    clips[f'grass{i}'] = clip('0854/0854.ogg', at - 0.05, 0.42, 'highpass=220,lowpass=9000', out=0.22, into=0.03)
for i, name in enumerate(['metal_sheet_01', 'metal_sheet_02', 'metal_sheet_03', 'metal_sheet_05']):
    clips[f'mesh{i}'] = clip(next((SOURCE / METAL).rglob(name + '.ogg')).relative_to(SOURCE), 0, 0.42, 'lowpass=5200', out=0.2)
for i, (at, length) in enumerate([(9.2, 0.85), (22.4, 0.65), (0.14, 0.85), (13.46, 1.2)]):
    clips[f'paper{i}'] = clip('0785/0785.ogg', at, length, 'highpass=250', out=0.15)
for i, at in enumerate([5.2, 9.9]):
    clips[f'stuck{i}'] = clip('0792/0792.ogg', at, 0.2, out=0.08)
# It hits its stop a third of a second in, as the drawer does.
clips['drawer'] = clip('0792/0792.ogg', 2.55, 1.3, out=0.5, into=0.03)
clips['gate'] = clip('2355/2355.ogg', 0.05, 2.2, out=0.4)
clips['hinge'] = clip('2357/2357.ogg', 0.12, 1.75, out=0.3)
clips['creak'] = clip('1094/1094.ogg', 2.82, 0.85, 'highpass=250', out=0.3, into=0.02)
for name, file, length, out in [('bolt', 'lock_open_01', 0.7, 0.1), ('slam', 'metal_slam_01', 0.55, 0.2),
                                ('stop', 'wood_slam_04', 0.38, 0.15), ('knock', 'wood_hit_05', 0.3, 0.1)]:
    clips[name] = clip(next((SOURCE / METAL).rglob(file + '.ogg')).relative_to(SOURCE), 0, length, out=out)

quiet = np.zeros(round(QUIET * RATE))
places, parts, at = {}, [quiet], QUIET
for name, sound in clips.items():
    places[name] = [round(at, 4), round(len(sound) / RATE, 4)]
    parts += [sound, quiet]
    at += len(sound) / RATE + QUIET
write('effects', np.concatenate(parts), '80k')
TABLE.write_text(json.dumps(loops | places, separators=(',', ':')).replace('],', '],\n') + '\n')
