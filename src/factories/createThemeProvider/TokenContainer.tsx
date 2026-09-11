import { ReactElement, useContext, useMemo } from 'react';

import { ConfigProvider } from 'antd';

import { serializeCSS } from '@/core';
import { useAntdTheme, useThemeMode } from '@/hooks';
import { StyledThemeProvider, Theme } from '@/types';

import type { ThemeProviderProps } from './type';

interface TokenContainerProps<T, S = Record<string, string>>
  extends Pick<
    ThemeProviderProps<T, S>,
    'children' | 'customToken' | 'customStylish' | 'prefixCls'
  > {
  StyledThemeProvider: StyledThemeProvider;
  defaultCustomToken?: ThemeProviderProps<T, S>['customToken'];
}

const TokenContainer: <T, S>(props: TokenContainerProps<T, S>) => ReactElement | null = ({
  children,
  customToken: customTokenOrFn,
  defaultCustomToken: defaultCustomTokenFn,
  customStylish: stylishOrGetStylish,
  prefixCls,
  StyledThemeProvider,
}) => {
  const themeState = useThemeMode();
  const { appearance, isDarkMode } = themeState;
  const { stylish: antdStylish, ...token } = useAntdTheme();

  // 获取默认的自定义 token
  const defaultCustomToken = useMemo(() => {
    if (!defaultCustomTokenFn) return {};

    if (defaultCustomTokenFn instanceof Function) {
      return defaultCustomTokenFn({ token, appearance, isDarkMode });
    }

    return defaultCustomTokenFn;
  }, [defaultCustomTokenFn, token, appearance]);

  // 获取 自定义 token
  const customToken = useMemo(() => {
    if (customTokenOrFn instanceof Function) {
      return { ...defaultCustomToken, ...customTokenOrFn({ token, appearance, isDarkMode }) };
    }

    return { ...defaultCustomToken, ...customTokenOrFn };
  }, [defaultCustomToken, customTokenOrFn, token, appearance]);

  // 获取 stylish
  const customStylish = useMemo(() => {
    if (!stylishOrGetStylish) return {};

    return stylishOrGetStylish({
      token: { ...token, ...customToken } as any,
      stylish: antdStylish,
      appearance,
      isDarkMode,
      css: serializeCSS,
    });
  }, [stylishOrGetStylish, token, customToken, antdStylish, appearance]);

  const stylish = useMemo(
    () => ({ ...customStylish, ...antdStylish }),
    [customStylish, antdStylish],
  );

  // Expose iconPrefixCls alongside prefixCls so useTheme() can return the
  // emotion theme as-is when both prefixes match, instead of re-spreading it.
  const { iconPrefixCls } = useContext(ConfigProvider.ConfigContext);

  // The theme object feeds emotion's ThemeProvider. Building it inline creates a
  // fresh identity on every render, which invalidates the useMemo(...) calls in
  // every downstream useStyles() consumer (each style factory re-runs and every
  // css`` block gets re-serialized). Memoize it so the identity is stable.
  const theme = useMemo<Theme>(
    () => ({
      ...token,
      ...(customToken as any),
      stylish: stylish as any,
      ...themeState,
      prefixCls,
      iconPrefixCls,
    }),
    [token, customToken, stylish, themeState, prefixCls, iconPrefixCls],
  );

  return <StyledThemeProvider theme={theme}>{children}</StyledThemeProvider>;
};

export default TokenContainer;
