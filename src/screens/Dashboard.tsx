import { useAppData } from '../state/AppDataContext';
import {
  OverallCard,
  PaceCard,
  PartsCard,
  StepMapCard,
  TestamentCard,
  TogetherDaysCard,
} from '../components/dashboard';

// 카드는 위치를 고정하지 않고 너비에 따라 흐른다. 순서는 모든 너비에서 같다.
export function Dashboard({ onOpenStep }: { onOpenStep: (stepId: number) => void }) {
  const { data } = useAppData();
  return (
    <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,19rem),1fr))] items-start gap-4 pt-1">
      <OverallCard />
      <TogetherDaysCard />
      <StepMapCard onOpenStep={onOpenStep} />
      <PartsCard />
      <TestamentCard />
      {data.settings.showPace && <PaceCard />}
    </div>
  );
}
