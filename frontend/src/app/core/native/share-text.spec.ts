import { Capacitor } from '@capacitor/core';
import { Share } from '@capacitor/share';

import { shareText } from './share-text';

vi.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: vi.fn() } }));
vi.mock('@capacitor/share', () => ({ Share: { share: vi.fn(async () => ({})) } }));

describe('shareText', () => {
  afterEach(() => vi.clearAllMocks());

  it('should open wa.me with the encoded text in the browser', async () => {
    vi.mocked(Capacitor.isNativePlatform).mockReturnValue(false);
    const open = vi.spyOn(window, 'open').mockReturnValue(null);

    await shareText('*Novembro*: R$ 10 & mais');

    expect(open).toHaveBeenCalledWith(
      'https://wa.me/?text=*Novembro*%3A%20R%24%2010%20%26%20mais',
      '_blank',
      'noopener',
    );
    expect(Share.share).not.toHaveBeenCalled();
  });

  it('should open the share sheet on Android and ignore a cancel', async () => {
    vi.mocked(Capacitor.isNativePlatform).mockReturnValue(true);
    vi.mocked(Share.share).mockRejectedValueOnce(new Error('Share canceled'));

    await expect(shareText('oi')).resolves.toBeUndefined();

    expect(Share.share).toHaveBeenCalledWith({ text: 'oi' });
  });
});
