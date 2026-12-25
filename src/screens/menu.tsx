import { ScrollView } from "react-native";

import { ChoiceRow } from "@/components/choice-row";
import { PageHeader } from "@/components/page-header";
import { Rule } from "@/components/ui";

type Props = {
  topInset: number;
  onBack: () => void;
  onIndoor: () => void;
  onOutdoor: () => void;
  onCounter: () => void;
  onTimer: () => void;
  onReferee: () => void;
};

export function MenuScreen({ topInset, onBack, onIndoor, onOutdoor, onCounter, onTimer, onReferee }: Props) {
  return (
    <ScrollView showsVerticalScrollIndicator={false}>
      <PageHeader title="Antrenman" subtitle="Yapacağın çalışmayı seç." topInset={topInset} onBack={onBack} rule={false} />
      <Rule style={{ marginTop: 20 }} />

      <ChoiceRow icon="indoor" title="İç mekan" subtitle="Salon antrenmanı · 18–30 m" onPress={onIndoor} />
      <ChoiceRow icon="sun" title="Dış mekan" subtitle="Açık alan · 30–90 m" onPress={onOutdoor} />
      <ChoiceRow icon="crosshair" title="Teknik antrenman" subtitle="Ok sayacı ve teknik çalışma" onPress={onCounter} />
      <ChoiceRow icon="timer" title="Süre sayacı" subtitle="Kornalı hazırlık ve atış süresi" onPress={onTimer} />
      <ChoiceRow icon="camera" title="Dijital hakem" subtitle="Şüpheli ok için fotoğraflı ölçüm" onPress={onReferee} last />
      <Rule />
    </ScrollView>
  );
}
