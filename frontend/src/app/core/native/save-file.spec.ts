import { Capacitor } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

import { saveFile } from './save-file';

vi.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: vi.fn() } }));
vi.mock('@capacitor/filesystem', () => ({
  Directory: { Cache: 'CACHE' },
  Filesystem: {
    rmdir: vi.fn(async () => undefined),
    writeFile: vi.fn(async () => ({ uri: 'file:///cache/exports/dados.zip' })),
  },
}));
vi.mock('@capacitor/share', () => ({ Share: { share: vi.fn(async () => ({})) } }));

describe('saveFile', () => {
  const blob = new Blob(['oi'], { type: 'application/zip' });

  afterEach(() => vi.clearAllMocks());

  it('should download through a link in the browser', async () => {
    vi.mocked(Capacitor.isNativePlatform).mockReturnValue(false);
    URL.createObjectURL = vi.fn(() => 'blob:dados');
    URL.revokeObjectURL = vi.fn();
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => undefined);

    await saveFile(blob, 'dados.zip');

    const link = click.mock.contexts[0] as HTMLAnchorElement;
    expect(link.download).toBe('dados.zip');
    expect(link.href).toBe('blob:dados');
    expect(Filesystem.writeFile).not.toHaveBeenCalled();
  });

  it('should replace the previous copy in the app cache and open the share sheet on Android', async () => {
    vi.mocked(Capacitor.isNativePlatform).mockReturnValue(true);

    await saveFile(blob, 'dados.zip');

    expect(Filesystem.rmdir).toHaveBeenCalledWith({
      path: 'exports',
      directory: Directory.Cache,
      recursive: true,
    });
    // "oi" em Base64.
    expect(Filesystem.writeFile).toHaveBeenCalledWith({
      path: 'exports/dados.zip',
      data: 'b2k=',
      directory: Directory.Cache,
      recursive: true,
    });
    expect(Share.share).toHaveBeenCalledWith({
      title: 'dados.zip',
      files: ['file:///cache/exports/dados.zip'],
    });
  });

  it('should not treat closing the share sheet as an error', async () => {
    vi.mocked(Capacitor.isNativePlatform).mockReturnValue(true);
    vi.mocked(Share.share).mockRejectedValueOnce(new Error('Share canceled'));

    await expect(saveFile(blob, 'dados.zip')).resolves.toBeUndefined();
  });
});
