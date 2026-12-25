import { useState } from "react";

import type { ScoreOption, Shot } from "@/lib/archery";

/**
 * Ok listesi ve seçili ok durumu.
 * - Seçili ok yokken tuşa basmak yeni ok ekler.
 * - Bir ok seçiliyken tuşa basmak o oku değiştirir.
 * - Geri al, seçili ok varsa onu siler, yoksa son oku kaldırır.
 */
export function useShotEditor(goal: number | null = null) {
  const [shots, setShots] = useState<Shot[]>([]);
  const [selected, setSelected] = useState<number | null>(null);

  const press = (option: ScoreOption) => {
    const shot: Shot = { value: option.value, x: option.x === true };

    if (selected !== null) {
      setShots((previous) =>
        previous.map((item, index) => (index === selected ? shot : item)),
      );
      setSelected(null);
      return;
    }

    setShots((previous) =>
      goal !== null && previous.length >= goal ? previous : [...previous, shot],
    );
  };

  const remove = () => {
    if (selected !== null) {
      setShots((previous) => previous.filter((_, index) => index !== selected));
      setSelected(null);
    } else {
      setShots((previous) => previous.slice(0, -1));
    }
  };

  /** Seçili okun puanını değiştirir (dijital hakem sonucu için). */
  const replaceSelected = (shot: Shot) => {
    if (selected === null) return;
    setShots((previous) => previous.map((item, index) => (index === selected ? shot : item)));
    setSelected(null);
  };

  const reset = (next: Shot[] = []) => {
    setShots(next);
    setSelected(null);
  };

  return { shots, selected, setSelected, press, remove, replaceSelected, reset };
}
