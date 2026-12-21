import { Note } from 'tonal';
import { describe, expect, it } from 'vitest';
import {
  formatDisplayedNote,
  resolveStaffDisplayNote,
  spellNoteForTonality,
} from '../src/utils/staffNotation';
import { matchStaffPointerNote, staffY } from '../src/utils/staffPointer';
import { resolveSelectionTonality } from '../src/utils/tonality';

describe('staff notation helpers', () => {
  it('keeps sharps when flat preference is disabled', () => {
    expect(resolveStaffDisplayNote('A#4', false)).toEqual({
      normalizedNote: 'A#4',
      accidental: '♯',
    });
  });

  it('converts enharmonic notes to flats when flat preference is enabled', () => {
    expect(resolveStaffDisplayNote('A#4', true)).toEqual({
      normalizedNote: 'Bb4',
      accidental: '♭',
    });
  });

  it('formats scientific labels with flats when requested', () => {
    expect(formatDisplayedNote('A#4', 'scientific', true)).toBe('B♭4');
    expect(
      formatDisplayedNote('A#4', 'scientific', true, { includeOctave: false }),
    ).toBe('B♭');
  });

  it('formats solfege labels with flats when requested', () => {
    expect(formatDisplayedNote('A#4', 'solfege', true)).toBe('Si♭4');
  });

  it('uses the key spelling without changing pitch or octave', () => {
    const cMinor = resolveSelectionTonality('C', 'minor', null);
    expect(spellNoteForTonality('D#4', cMinor)).toBe('Eb4');
    expect(spellNoteForTonality('G#4', cMinor)).toBe('Ab4');
    expect(spellNoteForTonality('A#3', cMinor)).toBe('Bb3');

    const cSharpMajor = resolveSelectionTonality('C#', 'major', null);
    expect(spellNoteForTonality('F4', cSharpMajor)).toBe('E#4');
    expect(spellNoteForTonality('C4', cSharpMajor)).toBe('B#3');
    expect(spellNoteForTonality('D#4', null)).toBe('D#4');
  });

  it('spells every major and minor scale and arpeggio pitch in its key', () => {
    const tonics = [
      'C',
      'C#',
      'D',
      'D#',
      'E',
      'F',
      'F#',
      'G',
      'G#',
      'A',
      'A#',
      'B',
    ];

    for (const tonic of tonics) {
      for (const mode of ['major', 'minor'] as const) {
        const scale = resolveSelectionTonality(tonic, mode, null);
        const arpeggio = resolveSelectionTonality(
          tonic,
          null,
          mode === 'major' ? 'arp:M' : 'arp:m',
        );
        expect(arpeggio).toEqual(scale);
        if (!scale) throw new Error(`Missing key: ${tonic} ${mode}`);

        for (let midi = 48; midi <= 83; midi += 1) {
          const note = Note.fromMidiSharps(midi);
          const expected = scale.scale.find(
            (pitchClass) =>
              Note.get(pitchClass).chroma === Note.get(note).chroma,
          );
          if (!expected) continue;

          const written = spellNoteForTonality(note, scale);
          expect(Note.get(written).pc).toBe(expected);
          expect(Note.midi(written)).toBe(midi);
        }

        for (const staff of ['treble', 'bass'] as const) {
          const candidates = Array.from({ length: 12 }, (_, index) =>
            Note.fromMidiSharps((staff === 'treble' ? 60 : 48) + index),
          ).filter((note) =>
            scale.scale.some(
              (pitchClass) =>
                Note.get(pitchClass).chroma === Note.get(note).chroma,
            ),
          );
          const written = candidates.map((note) =>
            spellNoteForTonality(note, scale),
          );
          for (const note of written) {
            expect(
              matchStaffPointerNote({
                x: 500,
                y: staffY(note, staff),
                staff,
                playableNotes: written,
              }),
            ).toBe(note);
          }
        }
      }
    }
  });
});
