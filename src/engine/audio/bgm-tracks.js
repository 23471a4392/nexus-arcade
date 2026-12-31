/**
 * Original multi-channel chiptune / synthwave loop compositions for
 * the lobby and all 3 flagship Nexus Arcade games plus boss/end states.
 * Drum encoding: 0 = rest, 1 = kick, 2 = snare, 3 = hi-hat, 4 = kick+hat
 */

export const BGM_TRACKS = {
  lobby: {
    id: 'lobby',
    title: 'Neon Lobby Pulse',
    bpm: 112,
    stepsPerBeat: 2,
    swing: 0.08,
    bass: [
      'A2', 0, 'A2', 0, 'F2', 0, 'F2', 0,
      'C2', 0, 'C2', 0, 'G2', 0, 'G2', 0,
      'A2', 0, 'A2', 0, 'F2', 0, 'F2', 0,
      'D2', 0, 'D2', 0, 'E2', 0, 'E2', 0
    ],
    lead: [
      'E4', 0, 'A4', 0, 'C5', 0, 'B4', 0,
      'A4', 0, 0, 0, 'G4', 0, 'E4', 0,
      'F4', 0, 'A4', 0, 'C5', 0, 'D5', 0,
      'E5', 0, 'B4', 0, 'G#4', 0, 0, 0
    ],
    arp: [
      'A3', 'C4', 'E4', 'A4', 'F3', 'A3', 'C4', 'F4',
      'C3', 'E3', 'G3', 'C4', 'G3', 'B3', 'D4', 'G4'
    ],
    drums: [1, 3, 2, 3, 1, 3, 2, 3, 1, 3, 2, 3, 4, 3, 2, 3]
  },

  arcade: {
    id: 'arcade',
    title: 'Prism Bounce',
    bpm: 132,
    stepsPerBeat: 2,
    swing: 0.04,
    bass: [
      'C3', 'C3', 'E3', 'C3', 'F3', 'F3', 'A3', 'F3',
      'G3', 'G3', 'B3', 'G3', 'E3', 'E3', 'G3', 'D3',
      'C3', 'C3', 'E3', 'C3', 'A2', 'A2', 'C3', 'E3',
      'F2', 'F2', 'A2', 'C3', 'G2', 'G2', 'B2', 'G2'
    ],
    lead: [
      'C5', 0, 'E5', 'G5', 'A5', 0, 'G5', 0,
      'F5', 0, 'E5', 'D5', 'C5', 0, 0, 0,
      'E5', 0, 'G5', 'C6', 'B5', 0, 'A5', 0,
      'G5', 'F5', 'E5', 'D5', 'C5', 0, 'B4', 0
    ],
    arp: [
      'C4', 'E4', 'G4', 'E4', 'F4', 'A4', 'C5', 'A4',
      'G4', 'B4', 'D5', 'B4', 'E4', 'G4', 'B4', 'G4'
    ],
    drums: [4, 0, 2, 3, 1, 3, 2, 0, 4, 0, 2, 3, 1, 1, 2, 3]
  },

  space: {
    id: 'space',
    title: 'Orbit Watch',
    bpm: 126,
    stepsPerBeat: 2,
    swing: 0.0,
    bass: [
      'D2', 'D2', 'D2', 'F2', 'D2', 'D2', 'G2', 'F2',
      'Bb1', 'Bb1', 'Bb1', 'D2', 'C2', 'C2', 'E2', 'C2',
      'D2', 'D2', 'A2', 'D2', 'G2', 'G2', 'Bb2', 'G2',
      'A2', 'A2', 'G2', 'F2', 'E2', 'E2', 'A1', 'C#2'
    ],
    lead: [
      'A4', 0, 'D5', 'F5', 'E5', 0, 'D5', 0,
      'C5', 0, 'Bb4', 'A4', 'G4', 0, 'A4', 0,
      'D5', 0, 'F5', 'A5', 'G5', 0, 'F5', 0,
      'E5', 'D5', 'C#5', 'A4', 'D5', 0, 0, 0
    ],
    arp: [
      'D4', 'F4', 'A4', 'D5', 'Bb3', 'D4', 'F4', 'Bb4',
      'C4', 'E4', 'G4', 'C5', 'A3', 'C#4', 'E4', 'A4'
    ],
    drums: [1, 3, 2, 3, 4, 3, 2, 3, 1, 3, 2, 3, 1, 2, 2, 3]
  },

  cyberpunk: {
    id: 'cyberpunk',
    title: 'Rewind District',
    bpm: 136,
    stepsPerBeat: 2,
    swing: 0.06,
    bass: [
      'E2', 'E2', 'G2', 'E2', 'A2', 'A2', 'G2', 'E2',
      'C2', 'C2', 'E2', 'C2', 'D2', 'D2', 'F#2', 'D2',
      'E2', 'E2', 'B2', 'E2', 'C2', 'C2', 'G2', 'C2',
      'A1', 'A1', 'E2', 'A1', 'B1', 'B1', 'D#2', 'B1'
    ],
    lead: [
      'E5', 0, 'B4', 'E5', 'G5', 0, 'F#5', 0,
      'E5', 0, 'D5', 'B4', 'C5', 0, 'D5', 0,
      'E5', 0, 'G5', 'A5', 'B5', 0, 'G5', 0,
      'F#5', 'E5', 'D#5', 'B4', 'E5', 0, 0, 0
    ],
    arp: [
      'E4', 'G4', 'B4', 'E5', 'C4', 'E4', 'G4', 'C5',
      'D4', 'F#4', 'A4', 'D5', 'B3', 'D#4', 'F#4', 'B4'
    ],
    drums: [4, 3, 2, 3, 4, 3, 2, 3, 4, 3, 2, 3, 1, 3, 2, 2]
  },

  boss: {
    id: 'boss',
    title: 'Core Dreadnought',
    bpm: 148,
    stepsPerBeat: 2,
    swing: 0.0,
    bass: [
      'C2', 'C2', 'C#2', 'C2', 'G2', 'C2', 'Eb2', 'C2',
      'C2', 'C2', 'C#2', 'C2', 'Ab2', 'G2', 'F2', 'Eb2',
      'D2', 'D2', 'Eb2', 'D2', 'A2', 'D2', 'F2', 'D2',
      'G2', 'G2', 'F2', 'Eb2', 'D2', 'C2', 'B1', 'G1'
    ],
    lead: [
      'C5', 'Eb5', 'G5', 'Ab5', 'G5', 'Eb5', 'C5', 'B4',
      'C5', 'Eb5', 'G5', 'C6', 'Bb5', 'Ab5', 'G5', 0,
      'D5', 'F5', 'A5', 'Bb5', 'A5', 'F5', 'D5', 'C#5',
      'G5', 'F5', 'Eb5', 'D5', 'C5', 0, 'G4', 0
    ],
    arp: [
      'C4', 'Eb4', 'G4', 'C5', 'Ab3', 'C4', 'Eb4', 'Ab4',
      'D4', 'F4', 'A4', 'D5', 'G3', 'B3', 'D4', 'G4'
    ],
    drums: [4, 1, 2, 3, 4, 1, 2, 2, 4, 1, 2, 3, 4, 2, 2, 4]
  },

  victory: {
    id: 'victory',
    title: 'Sector Cleared',
    bpm: 138,
    stepsPerBeat: 2,
    swing: 0.0,
    bass: ['C3', 'E3', 'G3', 'C4', 'F3', 'A3', 'G3', 'B3'],
    lead: ['C5', 'E5', 'G5', 'C6', 'A5', 'C6', 'G5', 0],
    arp: ['C4', 'E4', 'G4', 'C5', 'F4', 'A4', 'G4', 'B4'],
    drums: [1, 3, 2, 3, 1, 3, 4, 2]
  },

  gameover: {
    id: 'gameover',
    title: 'Signal Lost',
    bpm: 84,
    stepsPerBeat: 2,
    swing: 0.0,
    bass: ['A2', 0, 'G2', 0, 'F2', 0, 'E2', 0],
    lead: ['C5', 0, 'B4', 0, 'A4', 0, 'G#4', 0],
    arp: ['A3', 'C4', 'E4', 0, 'E3', 'G#3', 'B3', 0],
    drums: [1, 0, 0, 0, 2, 0, 0, 0]
  }
};

export function getBgmTrack(themeId) {
  return BGM_TRACKS[themeId] || BGM_TRACKS.arcade;
}

export function listBgmTracks() {
  return Object.values(BGM_TRACKS).map(track => ({
    id: track.id,
    title: track.title,
    bpm: track.bpm,
    steps: Math.max(track.bass.length, track.lead.length, track.drums.length)
  }));
}

export function estimateTrackDurationSec(themeId) {
  const track = getBgmTrack(themeId);
  const steps = Math.max(track.bass.length, track.lead.length, track.drums.length);
  const stepSec = 60 / track.bpm / track.stepsPerBeat;
  return Math.round(steps * stepSec * 100) / 100;
}
