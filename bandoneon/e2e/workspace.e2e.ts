import { expect, test, type Download, type Page } from '@playwright/test';
import JSZip from 'jszip';
import { readFile } from 'node:fs/promises';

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

test('exports blank keyboards and restores the selected hand', async ({
  page,
}) => {
  await openWorkspace(page);
  const left = page.getByRole('button', { name: 'left', exact: true });
  await left.click();
  await expect(left).toHaveAttribute('aria-pressed', 'true');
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
});

test('exports the complete PDF collection and restores the selection', async ({
  page,
}) => {
  await openWorkspace(page);
  const left = page.getByRole('button', { name: 'left', exact: true });
  await left.click();
  await expect(left).toHaveAttribute('aria-pressed', 'true');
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
  await expect(
    page.getByRole('button', { name: 'open', exact: true }),
  ).toHaveAttribute('aria-pressed', 'true');
  await expect(
    page.getByRole('button', { name: 'white keys', exact: true }),
  ).toHaveAttribute('aria-pressed', 'true');
});
