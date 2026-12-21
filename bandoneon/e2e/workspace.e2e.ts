import { expect, test, type Download, type Page } from '@playwright/test';
import JSZip from 'jszip';
import { readFile } from 'node:fs/promises';
import { Note } from 'tonal';
import { staffY } from '../src/utils/staffPointer';

async function openWorkspace(page: Page) {
  await page.addInitScript(() => {
    localStorage.setItem(
      'settings',
      JSON.stringify({ locale: 'en', soundEnabled: false }),
    );
  });
  await page.goto('/');
  await expect(page.locator('[data-bandoneon-key]')).not.toHaveCount(0);
}

async function readArchive(download: Download) {
  const path = await download.path();
  if (!path)
    throw new Error('The browser did not provide the downloaded file.');
  return JSZip.loadAsync(await readFile(path));
}

async function expectPdfFiles(zip: JSZip, names: string[]) {
  expect(Object.keys(zip.files).sort()).toEqual([...names].sort());
  for (const name of names) {
    const file = zip.file(name);
    if (!file) throw new Error(`Missing PDF: ${name}`);
    const bytes = await file.async('uint8array');
    expect(bytes.length).toBeGreaterThan(100);
    expect(Buffer.from(bytes.subarray(0, 5)).toString()).toBe('%PDF-');
  }
}

test('switches hands and displays controls on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await openWorkspace(page);
  await page.getByRole('button', { name: 'Controls', exact: true }).click();
  const left = page.getByRole('button', { name: 'left', exact: true });
  await left.click();
  await expect(left).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Close controls' }).click();
  await expect(page.locator('[data-bandoneon-key]')).not.toHaveCount(0);
});

for (const viewport of [
  { width: 375, height: 812 },
  { width: 768, height: 1024 },
]) {
  test(`keeps the workspace usable at ${viewport.width}px`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await openWorkspace(page);
    const keyboard = page
      .locator('svg')
      .filter({ has: page.locator('[data-bandoneon-key]') });
    const bounds = await keyboard.boundingBox();
    if (!bounds) throw new Error('Keyboard is not visible.');
    expect(bounds.height).toBeLessThanOrEqual(
      Math.min(viewport.height * 0.6, 544) + 1,
    );
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(viewport.width);
    await page
      .getByRole('button', { name: 'Open settings', exact: true })
      .click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'pedal', exact: true }),
    ).toHaveCount(0);
    await page.getByRole('button', { name: 'flat', exact: true }).click();
    await page.getByRole('button', { name: 'Close settings' }).click();
    const flatBounds = await keyboard.boundingBox();
    if (!flatBounds) throw new Error('Flat keyboard is not visible.');
    expect(flatBounds.height).toBeLessThanOrEqual(
      Math.max(192, Math.min(viewport.width * 0.6, 320)) + 1,
    );
  });
}

async function selectLeftHandNotes(page: Page) {
  await page.keyboard.down('Shift');
  await page.locator('[data-bandoneon-key][data-note="C3"]').first().click();
  await page.locator('[data-bandoneon-key][data-note="E3"]').first().click();
  await page.keyboard.up('Shift');
  await expect(page.locator('[data-bandoneon-key].selected')).toHaveCount(2);
}

test('exports blank keyboards and restores the selected hand', async ({
  page,
}) => {
  await openWorkspace(page);
  const left = page.getByRole('button', { name: 'left', exact: true });
  await left.click();
  await expect(left).toHaveAttribute('aria-pressed', 'true');
  await selectLeftHandNotes(page);
  const staff = page.locator('svg[viewBox="0 -52 1320 576"]');
  const staffBefore = await staff.textContent();
  const [download] = await Promise.all([
    page.waitForEvent('download', { timeout: 30_000 }),
    page.getByRole('button', { name: 'Blank keyboards', exact: true }).click(),
  ]);
  expect(download.suggestedFilename()).toBe('teclados-vacios.zip');
  await expectPdfFiles(await readArchive(download), [
    'teclado-vacio-izquierda.pdf',
    'teclado-vacio-derecha.pdf',
  ]);
  await expect(left).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[data-bandoneon-key].selected')).toHaveCount(2);
  expect(await staff.textContent()).toBe(staffBefore);
});

test('exports the complete PDF collection and restores the selection', async ({
  page,
}) => {
  await openWorkspace(page);
  const left = page.getByRole('button', { name: 'left', exact: true });
  await left.click();
  await expect(left).toHaveAttribute('aria-pressed', 'true');
  await selectLeftHandNotes(page);
  const staff = page.locator('svg[viewBox="0 -52 1320 576"]');
  const staffBefore = await staff.textContent();
  const [download] = await Promise.all([
    page.waitForEvent('download', { timeout: 80_000 }),
    page.getByRole('button', { name: 'PDF collection', exact: true }).click(),
  ]);
  expect(download.suggestedFilename()).toBe('coleccion-bandoneon-pdf.zip');
  const variants = [
    'white-keys',
    'bemoles-black-keys',
    'sostenidos-black-keys',
    'bemoles-sin-escala',
    'sostenidos-sin-escala',
  ];
  const names = ['derecha', 'izquierda'].flatMap((side) =>
    ['abriendo', 'cerrando'].flatMap((direction) =>
      variants.map((variant) => `${side}-${direction}-${variant}.pdf`),
    ),
  );
  await expectPdfFiles(await readArchive(download), names);
  await expect(left).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[data-bandoneon-key].selected')).toHaveCount(2);
  expect(await staff.textContent()).toBe(staffBefore);
  await expect(
    page.getByRole('button', { name: 'open', exact: true }),
  ).toHaveAttribute('aria-pressed', 'true');
  await expect(
    page.getByRole('button', { name: 'white keys', exact: true }),
  ).toHaveAttribute('aria-pressed', 'true');
});

test('preserves browser shortcuts while retaining piano shortcuts', async ({
  page,
}) => {
  await openWorkspace(page);
  const result = await page.evaluate(() => {
    const shortcuts = [
      { key: 'r', ctrlKey: true },
      { key: 'r', metaKey: true },
      { key: 'ArrowLeft', altKey: true },
    ].map((options) => {
      const event = new KeyboardEvent('keydown', {
        ...options,
        bubbles: true,
        cancelable: true,
      });
      document.dispatchEvent(event);
      return event.defaultPrevented;
    });
    const note = new KeyboardEvent('keydown', {
      key: 'r',
      bubbles: true,
      cancelable: true,
    });
    document.dispatchEvent(note);
    document.dispatchEvent(
      new KeyboardEvent('keyup', { key: 'r', bubbles: true }),
    );
    return {
      shortcutsPrevented: shortcuts,
      notePrevented: note.defaultPrevented,
    };
  });
  expect(result).toEqual({
    shortcutsPrevented: [false, false, false],
    notePrevented: true,
  });
  await page.keyboard.down('r');
  await expect(page.locator('[data-bandoneon-key].selected')).not.toHaveCount(
    0,
  );
  await page.keyboard.up('r');
});

test('still plays notes when sound is enabled', async ({ page }) => {
  await page.addInitScript(() => {
    const createOscillator = AudioContext.prototype.createOscillator;
    AudioContext.prototype.createOscillator = function () {
      localStorage.setItem('test-oscillator-created', 'yes');
      return createOscillator.call(this);
    };
  });
  await openWorkspace(page);
  await page
    .getByRole('button', { name: 'Open settings', exact: true })
    .click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'on', exact: true })
    .last()
    .click();
  await page.getByRole('button', { name: 'Close settings' }).click();
  await page.locator('[data-bandoneon-key][data-note="C4"]').first().click();
  await expect
    .poll(() =>
      page.evaluate(() => localStorage.getItem('test-oscillator-created')),
    )
    .toBe('yes');
});

for (const selection of [
  {
    type: 'scale',
    mode: 'minor',
    tonic: 'C',
    hand: 'right',
    start: 'C4',
    note: 'D#4',
    written: 'Eb4',
  },
  {
    type: 'scale',
    mode: 'major',
    tonic: 'F',
    hand: 'right',
    start: 'F4',
    note: 'A#4',
    written: 'Bb4',
  },
  {
    type: 'arpeggio',
    mode: 'minor',
    tonic: 'C',
    hand: 'right',
    start: 'C4',
    note: 'D#4',
    written: 'Eb4',
  },
  {
    type: 'arpeggio',
    mode: 'major',
    tonic: 'D',
    hand: 'right',
    start: 'D4',
    note: 'F#4',
    written: 'F#4',
  },
  {
    type: 'scale',
    mode: 'minor',
    tonic: 'C',
    hand: 'left',
    start: 'C3',
    note: 'D#3',
    written: 'Eb3',
  },
  {
    type: 'scale',
    mode: 'major',
    tonic: 'C#',
    hand: 'right',
    start: 'C#4',
    note: 'F4',
    written: 'E#4',
  },
] as const) {
  test(`staff drag follows ${selection.tonic} ${selection.mode} ${selection.type} on the ${selection.hand}`, async ({
    page,
  }) => {
    await page.addInitScript(() => {
      const createOscillator = AudioContext.prototype.createOscillator;
      AudioContext.prototype.createOscillator = function () {
        const oscillator = createOscillator.call(this);
        const setFrequency = oscillator.frequency.setValueAtTime.bind(
          oscillator.frequency,
        );
        oscillator.frequency.setValueAtTime = (frequency, time) => {
          localStorage.setItem('test-frequency', String(frequency));
          return setFrequency(frequency, time);
        };
        return oscillator;
      };
    });
    await openWorkspace(page);
    await page
      .getByRole('button', { name: 'Open settings', exact: true })
      .click();
    await page
      .getByRole('dialog')
      .getByRole('button', { name: 'on', exact: true })
      .last()
      .click();
    await page.getByRole('button', { name: 'Close settings' }).click();

    if (selection.hand === 'left') {
      await page.getByRole('button', { name: 'left', exact: true }).click();
    }

    const modeButtons = page.getByRole('button', {
      name: selection.mode,
      exact: true,
    });
    await (
      selection.type === 'scale' ? modeButtons.first() : modeButtons.last()
    ).click();
    if (selection.tonic !== 'C') {
      await page
        .locator('aside')
        .getByRole('button', {
          name: selection.tonic.replace('#', '♯'),
          exact: true,
        })
        .click();
    }

    const staff = page.locator('svg[viewBox="0 -52 1320 576"]');
    const clef = selection.hand === 'left' ? 'bass' : 'treble';
    const points = await staff.evaluate(
      (element, values) => {
        const matrix = (element as SVGSVGElement).getScreenCTM();
        if (!matrix) throw new Error('Staff has no screen transform.');
        return values.map(({ x, y }) => {
          const point = new DOMPoint(x, y).matrixTransform(matrix);
          return { x: point.x, y: point.y };
        });
      },
      [
        { x: 500, y: staffY(selection.start, clef) },
        { x: 900, y: staffY(selection.written, clef) },
      ],
    );

    const piano = page.locator(
      `button[title="${selection.note.replace('#', '♯')}"]`,
    );
    const initialStyle = await piano.getAttribute('style');
    await page.mouse.move(points[1].x, points[1].y);
    await expect(staff.locator('ellipse[fill-opacity="0.35"]')).toHaveAttribute(
      'cy',
      String(staffY(selection.written, clef)),
    );
    await page.mouse.move(points[0].x, points[0].y);
    await page.mouse.down();
    await expect
      .poll(async () =>
        Number(
          await page.evaluate(() => localStorage.getItem('test-frequency')),
        ),
      )
      .toBeCloseTo(Note.freq(selection.start)!, 2);
    await page.mouse.move(points[1].x, points[1].y);
    await expect
      .poll(async () =>
        Number(
          await page.evaluate(() => localStorage.getItem('test-frequency')),
        ),
      )
      .toBeCloseTo(Note.freq(selection.note)!, 2);
    await expect(
      page
        .locator(`[data-bandoneon-key][data-note="${selection.note}"]`)
        .first(),
    ).toHaveClass(/selected/);
    await expect(piano).not.toHaveAttribute('style', initialStyle!);
    const writtenNote = staff
      .locator(`[data-staff-note="${selection.note}"]`)
      .last();
    await expect(writtenNote).toHaveAttribute(
      'data-spelling',
      selection.written,
    );
    if (selection.written.includes('b'))
      await expect(writtenNote.locator('text')).toHaveText('♭');
    if (selection.written.includes('#'))
      await expect(writtenNote.locator('text')).toHaveText('♯');
    await page.mouse.up();

    const before = await staff.textContent();
    await page.getByRole('button', { name: '♭ flats' }).click();
    await expect(writtenNote).toHaveAttribute(
      'data-spelling',
      selection.written,
    );
    expect(await staff.textContent()).toBe(before);
  });
}

test.describe('touch interaction', () => {
  test.use({ hasTouch: true });

  test('tracks a finger across bandoneon buttons', async ({
    page,
    context,
  }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await openWorkspace(page);
    const first = page.locator('[data-bandoneon-key][data-note="C4"]').first();
    const second = page.locator('[data-bandoneon-key][data-note="E4"]').first();
    const firstBox = await first.boundingBox();
    const secondBox = await second.boundingBox();
    if (!firstBox || !secondBox)
      throw new Error('Keyboard buttons are not visible.');
    const client = await context.newCDPSession(page);
    await client.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [
        {
          x: firstBox.x + firstBox.width / 2,
          y: firstBox.y + firstBox.height / 2,
        },
      ],
    });
    await client.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [
        {
          x: secondBox.x + secondBox.width / 2,
          y: secondBox.y + secondBox.height / 2,
        },
      ],
    });
    await expect(second).toHaveClass(/selected/);
    await client.send('Input.dispatchTouchEvent', {
      type: 'touchEnd',
      touchPoints: [],
    });
  });
});
