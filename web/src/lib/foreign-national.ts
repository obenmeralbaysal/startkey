export const FOREIGN_NATIONAL_HELP = "Bu işaret tek başına dış yayını açmaz. Yabancı malik kontrolü ve malik izni ayrıca gerekir. İşareti değiştirirseniz bu kişinin yayındaki ilanları yeniden değerlendirilir; gereken kontrol yapılana kadar yayından kalkabilir.";

export type PublishEffect = { reevaluated?: number; taken_down?: number } | null | undefined;

/** Kayıt sonrası bildirim: etki varsa etkilenen ilan sayıları eklenir (Reonix yanıtındaki publish_effect). */
export function contactSavedMessage(effect: PublishEffect, base = "Kişi kaydedildi."): string {
  const reevaluated = Number(effect?.reevaluated ?? 0);
  const takenDown = Number(effect?.taken_down ?? 0);
  if (!reevaluated) return base;
  let text = base.replace(/\.$/, "") + ". Bu kişinin " + reevaluated + " ilanı yeniden değerlendirildi";
  if (takenDown > 0) text += "; " + takenDown + " ilan yayından kalktı";
  return text + ".";
}
