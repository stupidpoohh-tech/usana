import { lazy, Suspense, useMemo } from 'react';
import { MotionConfig } from 'motion/react';
import { loadContent, makeIndex, stepsOf } from './content';
import { useRoute } from './router';
import { Building } from './components/Building';
import { JourneyDone, SpaceView } from './components/SpaceView';

// 에디터는 개발 서버에서만 번들에 포함된다
const Editor = import.meta.env.DEV ? lazy(() => import('./editor/Editor')) : null;
// 3D PoC는 처음 열 때만 three.js를 불러온다
const Tour3D = lazy(() => import('./three/Tour3D'));

export default function App() {
  const route = useRoute();
  const { content, isDraft } = useMemo(() => loadContent(), []);
  const index = useMemo(() => makeIndex(content), [content]);

  let view: React.ReactNode;
  switch (route.view) {
    case 'editor':
      view = Editor ? (
        <Suspense fallback={null}>
          <Editor />
        </Suspense>
      ) : (
        <Building content={content} index={index} />
      );
      break;
    case '3d':
      view = (
        <Suspense fallback={<div className="boot">USANA</div>}>
          <Tour3D />
        </Suspense>
      );
      break;
    case 'space':
      view = <SpaceView content={content} index={index} spaceId={route.spaceId} />;
      break;
    case 'journey': {
      const tour = content.tours.find((t) => t.id === route.tourId) ?? content.tours[0];
      if (!tour) view = <Building content={content} index={index} />;
      else {
        const steps = stepsOf(tour);
        if (route.step >= steps.length) view = <JourneyDone content={content} tour={tour} />;
        else view = <SpaceView content={content} index={index} spaceId={steps[route.step].spaceId} journey={{ tour, step: route.step }} />;
      }
      break;
    }
    default:
      view = <Building content={content} index={index} floorId={route.floorId} spaceId={route.spaceId} />;
  }

  return (
    <MotionConfig reducedMotion="user">
      {view}
      {isDraft && route.view !== 'editor' && <div className="draft-flag">에디터 초안 미리보기 중</div>}
    </MotionConfig>
  );
}
