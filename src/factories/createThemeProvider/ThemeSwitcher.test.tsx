import { act, fireEvent, render } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ThemeModeContext } from '@/context';
import { useTheme } from '@/functions';
import { useThemeMode } from '@/hooks';
import { ThemeContextState } from '@/types';
import ThemeSwitcher, { ThemeSwitcherProps } from './ThemeSwitcher';

const mockUseTheme = {
  appearance: 'light',
  themeMode: 'light',
} as ThemeContextState;

const MockedChild = () => {
  const theme = useTheme();
  const { setThemeMode, setAppearance } = useThemeMode();
  return (
    <div style={{ background: theme.colorBgContainer }}>
      Mocked Child
      <div
        onClick={() => {
          setAppearance('dark');
        }}
      >
        switch-dark
      </div>
      <div
        onClick={() => {
          setThemeMode('dark');
        }}
      >
        theme-mode-dark
      </div>
    </div>
  );
};

const Component = (props: Partial<ThemeSwitcherProps>) => (
  <ThemeModeContext.Provider value={mockUseTheme}>
    <ThemeSwitcher {...props} useTheme={useTheme}>
      <MockedChild />
    </ThemeSwitcher>
  </ThemeModeContext.Provider>
);

describe('<ThemeSwitcher />', () => {
  it('should render the child component', () => {
    const { getByText } = render(<Component />);
    expect(getByText('Mocked Child')).toBeInTheDocument();
  });

  it('should render with default appearance', () => {
    const { container } = render(<Component />);
    expect(container.firstChild).toHaveStyle('background-color: #ffffff');
  });

  it.skip('should render with dark appearance', () => {
    const { container } = render(<Component appearance={'dark'} />);

    expect(container.firstChild).toHaveStyle('background-color: #000');
  });

  it('should render with light theme mode', () => {
    const { container } = render(<Component themeMode={'light'} />);

    expect(container.firstChild).toHaveStyle('background-color: #ffffff');
  });

  it.skip('should render with dark theme mode', () => {
    const { container } = render(<Component themeMode={'dark'} />);

    expect(container.firstChild).toHaveStyle('background-color: #000');
  });

  it('should call onAppearanceChange when appearance is changed', () => {
    const onAppearanceChange = vi.fn();
    const { getByText } = render(<Component onAppearanceChange={onAppearanceChange} />);

    const switchElement = getByText('switch-dark');
    fireEvent.click(switchElement);
    expect(onAppearanceChange).toHaveBeenCalledWith('dark');
  });

  it('should call onThemeModeChange when theme mode is changed', () => {
    const onThemeModeChange = vi.fn();
    const { getByText } = render(<Component onThemeModeChange={onThemeModeChange} />);

    const radioElement = getByText('theme-mode-dark');
    fireEvent.click(radioElement);
    expect(onThemeModeChange).toHaveBeenCalledWith('dark');
  });
});

describe('<ThemeSwitcher /> first frame appearance', () => {
  type MediaListener = (event: { matches: boolean }) => void;

  /** 可切换的系统偏好：mock window.matchMedia，返回控制句柄 */
  function mockSystemDark(initialDark: boolean) {
    const listeners = new Set<MediaListener>();
    const state = { matches: initialDark };
    const mediaQuery = {
      get matches() {
        return state.matches;
      },
      media: '(prefers-color-scheme: dark)',
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn((_: string, listener: MediaListener) => listeners.add(listener)),
      removeEventListener: vi.fn((_: string, listener: MediaListener) =>
        listeners.delete(listener),
      ),
      dispatchEvent: vi.fn(),
    };
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: vi.fn(() => mediaQuery),
    });
    return {
      setDark(dark: boolean) {
        state.matches = dark;
        act(() => {
          listeners.forEach((listener) => listener({ matches: dark }));
        });
      },
      listeners,
    };
  }

  const AppearanceProbe = () => {
    const { appearance, browserPrefers, themeMode } = useThemeMode();
    return (
      <div data-testid="probe">
        {appearance}|{browserPrefers}|{themeMode}
      </div>
    );
  };

  const ProbeComponent = (props: Partial<ThemeSwitcherProps>) => (
    <ThemeModeContext.Provider value={mockUseTheme}>
      <ThemeSwitcher {...props} useTheme={useTheme}>
        <AppearanceProbe />
      </ThemeSwitcher>
    </ThemeModeContext.Provider>
  );

  afterEach(() => {
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: vi.fn().mockImplementation((query) => ({
        matches: false,
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    });
  });

  it('defaultThemeMode="auto" + 系统深色：首帧即 dark（不依赖 setTimeout）', () => {
    mockSystemDark(true);
    const { getByTestId } = render(<ProbeComponent defaultThemeMode="auto" />);
    expect(getByTestId('probe').textContent).toBe('dark|dark|auto');
  });

  it('themeMode="dark"：首帧即 dark', () => {
    mockSystemDark(false);
    const { getByTestId } = render(<ProbeComponent themeMode="dark" />);
    expect(getByTestId('probe').textContent).toBe('dark|light|dark');
  });

  it('themeMode="auto"：系统主题切换后 appearance 跟随', () => {
    const system = mockSystemDark(true);
    const { getByTestId } = render(<ProbeComponent themeMode="auto" />);
    expect(getByTestId('probe').textContent).toBe('dark|dark|auto');

    system.setDark(false);
    expect(getByTestId('probe').textContent).toBe('light|light|auto');

    system.setDark(true);
    expect(getByTestId('probe').textContent).toBe('dark|dark|auto');
  });

  it('显式 appearance 优先于 themeMode 与系统偏好', () => {
    mockSystemDark(true);
    const { getByTestId } = render(<ProbeComponent appearance="light" themeMode="dark" />);
    expect(getByTestId('probe').textContent).toBe('light|dark|dark');
  });

  it('服务端渲染（SSR）首屏不读取系统偏好，避免水合不一致', () => {
    mockSystemDark(true);
    const html = renderToString(<ProbeComponent defaultThemeMode="auto" />);
    // SSR 使用 getServerSnapshot（light）；客户端首帧会同步拿到 dark
    const text = html.replace(/<!-- -->/g, '');
    expect(text).toContain('light|light|auto');
  });
});
