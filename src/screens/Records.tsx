import { BadgeCollection } from '../components/badges';
import { MemoList } from '../components/MemoList';

// 넓은 화면: 왼쪽 배지, 오른쪽 묵상 메모. 좁으면 아래로 이어진다.
export function Records() {
  return (
    <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,22rem),1fr))] items-start gap-4 pt-1">
      <BadgeCollection />
      <MemoList />
    </div>
  );
}
