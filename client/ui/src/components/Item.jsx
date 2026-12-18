import { useFocusable, setFocus } from '@noriginmedia/norigin-spatial-navigation'
import { useEffect } from 'react';

function classNames(...classes) {
    return classes.filter(Boolean).join(' ')
}

// className replaces the default size and look (used by the Home banner and tiles).
// stopRight keeps focus on the last item of a row instead of jumping elsewhere.
export default function Item({ children, onClick, focusKey, upFocusKey, className, stopRight }) {
  const { ref, focused } = useFocusable({
    focusKey,
    onEnterPress: () => onClick?.(),
    onArrowPress: (dir) => {
      if (dir === 'up' && upFocusKey) {
        setFocus(upFocusKey);
        return false;
      }
      if (dir === 'right' && stopRight) return false;
      return true;
    },
  });
  useEffect(() => {
    if (focused) {
      ref.current.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
        inline: 'center',
      });
    }
  }, [focused, ref]);

  return (
    <div
      ref={ref}
      onClick={onClick}
      className={classNames(
        'relative cursor-pointer hover-effect',
        className || 'bg-slate-900 rounded-3xl p-8 sm:p-10 h-[35vh] lg:w-[20vw] xs:w-[90vw] mb-4',
        focused ? 'focus' : '',
      )}
    >
      {children}
    </div>
  );
}