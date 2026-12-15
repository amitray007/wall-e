import { Sticker } from '../stickers/Sticker';
import { folder, heart, padlock, plane, search, trophy } from '../stickers/icons';
import type { StickerName } from '../types';

const ICONS = { folder, heart, padlock, plane, search, trophy };

/** Animated isometric art for empty states; loaded lazily so the gallery bundle stays small. */
export default function StickerArt({ name }: { name: StickerName }) {
  return <Sticker icon={ICONS[name]} loop={false} enter={0.05} replayOnHover label="" />;
}
