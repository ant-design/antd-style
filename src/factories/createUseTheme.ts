import { StyleEngine, Theme } from '@/types';
import { Context, useContext, useMemo } from 'react';

import { DEFAULT_THEME_CONTEXT } from '@/functions/setupStyled';
import { useAntdTheme } from '@/hooks/useAntdTheme';
import { useThemeMode } from '@/hooks/useThemeMode';
import { ConfigProvider } from 'antd';

interface CreateUseThemeOptions {
  StyleEngineContext: Context<StyleEngine>;
}

export const createUseTheme = (options: CreateUseThemeOptions) => (): Theme => {
  const { StyleEngineContext } = options;
  const {
    StyledThemeContext,
    CustomThemeContext,
    prefixCls: outPrefixCls,
  } = useContext(StyleEngineContext);

  const antdTheme = useAntdTheme();
  const themeState = useThemeMode();

  const defaultCustomTheme = useContext(CustomThemeContext);
  const styledTheme = useContext(StyledThemeContext ?? DEFAULT_THEME_CONTEXT) || {};

  const { iconPrefixCls, getPrefixCls } = useContext(ConfigProvider.ConfigContext);

  const antdPrefixCls = getPrefixCls();
  // 只有当用户在 createInstance 中传入与 ant 不一样的 prefixCls 时，才会使用用户的 prefixCls
  // 否则其他情况下都优先使用 antd 的 prefixCls
  const prefixCls = outPrefixCls && outPrefixCls !== 'ant' ? outPrefixCls : antdPrefixCls;

  // When a ThemeProvider is mounted above us, `initTheme` is never returned —
  // skip the expensive token spread in that case. antd-style computes this hook
  // per component instance, so every mounted useStyles() call was paying for a
  // full spread of the (hundreds-of-keys) antd token object for nothing.
  const initTheme = useMemo<Theme | undefined>(() => {
    if (styledTheme && Object.keys(styledTheme).length !== 0) return undefined;

    return {
      ...antdTheme,
      ...themeState,
      ...defaultCustomTheme,
      prefixCls,
      iconPrefixCls,
    };
  }, [styledTheme, antdTheme, themeState, defaultCustomTheme, prefixCls, iconPrefixCls]);

  // useTheme() is called by every useStyles() consumer. Returning a fresh object
  // per call defeats the useMemo(..., [props, theme]) caching inside createStyles:
  // the whole style factory re-runs and every css`` block is re-serialized, on
  // every render of every component. Stabilize the identity instead — when both
  // prefixes already live on the emotion theme (TokenContainer puts them there),
  // it can be returned as-is with the exact same shape.
  const styledResult = useMemo<Theme>(
    () =>
      styledTheme.prefixCls === prefixCls && styledTheme.iconPrefixCls === iconPrefixCls
        ? (styledTheme as Theme)
        : ({ ...styledTheme, prefixCls, iconPrefixCls } as Theme),
    [styledTheme, prefixCls, iconPrefixCls],
  );

  //  如果是个空值，说明没有套 Provider，返回 antdTheme 的默认值
  if (!styledTheme || Object.keys(styledTheme).length === 0) {
    return initTheme as Theme;
  }

  return styledResult;
};
