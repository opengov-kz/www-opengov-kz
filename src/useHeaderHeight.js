import { useLayoutEffect } from 'react';

// Sets --header-h on the referenced block to the measured height of the site header and follows it. The height depends
// on width and language (menu wrapping); the CSS of the block holds fallbacks for the prerendered HTML.
function useHeaderHeight(ref) {
    useLayoutEffect(() => {
        const block = ref.current;
        const header = document.querySelector('header');
        if (!block || !header) return undefined;
        const apply = () => block.style.setProperty('--header-h', `${header.getBoundingClientRect().height}px`);
        apply();
        if (typeof ResizeObserver === 'undefined') return undefined;
        const observer = new ResizeObserver(apply);
        observer.observe(header);
        return () => observer.disconnect();
    }, [ref]);
}

export default useHeaderHeight;
