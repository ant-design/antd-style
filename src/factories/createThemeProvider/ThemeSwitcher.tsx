import { FC, memo, ReactNode, useLayoutEffect, useSyncExternalStore } from 'react';
import useMergeValue from 'use-merge-value';

import { ThemeModeContext } from '@/context';
import { BrowserPrefers, ThemeAppearance, ThemeMode, UseTheme } from '@/types';
import { matchBrowserPrefers } from '@/utils/matchBrowserPrefers';
import { safeStartTransition } from '@/utils/safeStartTransition';

const getBrowserPrefers = (): BrowserPrefers =>
  matchBrowserPrefers('dark')?.matches ? 'dark' : 'light';

const getServerBrowserPrefers = (): BrowserPrefers => 'light';

const subscribeBrowserPrefers = (onChange: () => void) => {
  const mediaQuery = matchBrowserPrefers('dark');
  mediaQuery.addEventListener('change', onChange);
  return () => mediaQuery.removeEventListener('change', onChange);
};

const ThemeObserver: FC<{
  themeMode: ThemeMode;
  setAppearance: (value: ThemeAppearance) => void;
}> = ({ themeMode, setAppearance }) => {
  // 自动监听系统主题变更
  useLayoutEffect(() => {
    // 如果不是自动，就明确设定亮暗色
    if (themeMode !== 'auto') {
      setAppearance(themeMode);
      return;
    }

    // 首次匹配必须同步执行（layout effect 在浏览器绘制前 flush），
    // 否则会先按初始 appearance 渲染一帧、再切到系统明暗
    setAppearance(matchBrowserPrefers('dark').matches ? 'dark' : 'light');

    const mediaQuery = matchBrowserPrefers('dark');
    const onChange = () => {
      safeStartTransition(() => {
        setAppearance(matchBrowserPrefers('dark').matches ? 'dark' : 'light');
      });
    };
    mediaQuery.addEventListener('change', onChange);

    return () => {
      mediaQuery.removeEventListener('change', onChange);
    };
  }, [themeMode]);

  return null;
};

export interface ThemeSwitcherProps {
  /**
   * 应用的展示外观主题，只存在亮色和暗色两种
   * @default light
   */
  appearance?: ThemeAppearance;
  defaultAppearance?: ThemeAppearance;
  onAppearanceChange?: (appearance: ThemeAppearance) => void;
  /**
   * 主题的展示模式，有三种配置：跟随系统、亮色、暗色
   * 默认不开启自动模式，需要手动进行配置
   * @default light
   */
  themeMode?: ThemeMode;
  defaultThemeMode?: ThemeMode;
  onThemeModeChange?: (themeMode: ThemeMode) => void;

  children: ReactNode;
  useTheme: UseTheme;
}

const ThemeSwitcher: FC<ThemeSwitcherProps> = memo(
  ({
    children,
    appearance: appearanceProp,
    defaultAppearance,
    onAppearanceChange,
    themeMode: themeModeProps,
    defaultThemeMode,
    onThemeModeChange,
    useTheme,
  }) => {
    const { appearance: upperAppearance, themeMode: upperThemeMode } = useTheme();

    const [themeMode, setThemeMode] = useMergeValue<ThemeMode>('light', {
      value: themeModeProps,
      defaultValue: defaultThemeMode ?? upperThemeMode,
      onChange: (v) => onThemeModeChange?.(v),
    });

    const browserPrefers = useSyncExternalStore(
      subscribeBrowserPrefers,
      getBrowserPrefers,
      getServerBrowserPrefers,
    );

    // 首帧就解析出最终 appearance：显式/默认 appearance > 显式 themeMode > 系统偏好。
    // 不能一律从 'light' 起步再等 ThemeObserver 去改 —— 那样深色首屏会先白一帧。
    const initialAppearance: ThemeAppearance =
      appearanceProp ??
      defaultAppearance ??
      (themeMode === 'auto' ? browserPrefers : themeMode ?? upperAppearance);

    const [appearance, setAppearance] = useMergeValue<ThemeAppearance>(initialAppearance, {
      value: appearanceProp,
      defaultValue: initialAppearance,
      onChange: (v) => onAppearanceChange?.(v),
    });

    return (
      <ThemeModeContext.Provider
        value={{
          themeMode,
          setThemeMode,
          appearance,
          setAppearance,
          isDarkMode: appearance === 'dark',
          browserPrefers,
        }}
      >
        {
          // Wait until after client-side hydration to show
          typeof window !== 'undefined' && (
            <ThemeObserver themeMode={themeMode} setAppearance={setAppearance} />
          )
        }
        {children}
      </ThemeModeContext.Provider>
    );
  },
);

ThemeSwitcher.displayName = 'ThemeSwitcher';

export default ThemeSwitcher;
