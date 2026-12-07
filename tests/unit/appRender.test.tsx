import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import App from '../../src/App';
import { useAppStore } from '../../src/stores/appStore';

describe('Meridian Learning Application Shell', () => {
  beforeEach(() => {
    window.localStorage.clear();
    useAppStore.setState({
      activeView: 'home',
      dataMode: 'local-dev',
      selectedCourseId: 'course-functions-calculus',
      selectedLessonId: 'lesson-calc-1',
    });
  });

  it('renders the public landing page and navigates cleanly to Course Catalog and Visual Studio', async () => {
    render(<App />);

    await waitFor(() => {
      expect(screen.getByText(/Meridian Learning/i)).toBeInTheDocument();
    });

    const exploreButtons = await screen.findAllByRole('button', { name: /Courses/i });
    fireEvent.click(exploreButtons[0]);

    await waitFor(() => {
      expect(screen.getByText(/Functions, Derivatives & Visual Calculus/i)).toBeInTheDocument();
    });

    const studioButtons = await screen.findAllByRole('button', { name: /Visual Studio/i });
    fireEvent.click(studioButtons[0]);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Visual Learning Studio/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Function Grapher/i })).toBeInTheDocument();
    });
  });
});
