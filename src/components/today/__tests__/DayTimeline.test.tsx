import React from 'react';
import { screen, fireEvent, within } from '@testing-library/react';
import { renderWithGraphite } from '../../../test-helpers/render-with-graphite';
import { DayTimeline } from '../DayTimeline';
import { TimelineSegment } from '../../../utils/analytics';
import { Project } from '../../../types';

const projects: Project[] = [
  {
    id: 'p1',
    name: '案件A',
    description: '',
    monthlyCapacity: 0.4,
    isArchived: false,
    createdAt: '',
    updatedAt: '',
  },
];

const segment = (over: Partial<TimelineSegment>): TimelineSegment => ({
  id: 's1',
  projectId: 'p1',
  left: 20,
  width: 10,
  startTime: new Date(2026, 11, 1, 9, 30).toISOString(),
  endTime: new Date(2026, 11, 1, 11, 15).toISOString(),
  minutes: 105,
  isRunning: false,
  ...over,
});

describe('DayTimeline', () => {
  it('両端を除く毎時に区切り線を引き、3時間ごとの線を強調する', () => {
    renderWithGraphite(
      <DayTimeline
        segments={[]}
        nowPosition={null}
        projects={projects}
        todayTotalMs={0}
      />
    );

    const lines = screen.getAllByTestId('timeline-hour-line');
    // 6:00〜21:00 の帯なので、7時〜20時の14本
    expect(lines.map((l) => l.dataset.hour)).toEqual(
      Array.from({ length: 14 }, (_, i) => String(7 + i))
    );
    expect(
      lines.filter((l) => l.dataset.major === 'true').map((l) => l.dataset.hour)
    ).toEqual(['9', '12', '15', '18']);
  });

  it('区切り線は時刻に対応する位置に置く', () => {
    renderWithGraphite(
      <DayTimeline
        segments={[]}
        nowPosition={null}
        projects={projects}
        todayTotalMs={0}
      />
    );

    const nine = screen
      .getAllByTestId('timeline-hour-line')
      .find((l) => l.dataset.hour === '9');
    expect(nine).toHaveStyle({ left: '20%' });
  });

  it('区間にホバーすると、プロジェクト名・時間帯・分数を表示する', async () => {
    renderWithGraphite(
      <DayTimeline
        segments={[segment({})]}
        nowPosition={null}
        projects={projects}
        todayTotalMs={0}
      />
    );

    fireEvent.mouseOver(screen.getByTestId('timeline-segment'));

    const tooltip = await screen.findByRole('tooltip');
    expect(within(tooltip).getByText('案件A')).toBeInTheDocument();
    expect(
      within(tooltip).getByText('9:30 – 11:15 · 105 min')
    ).toBeInTheDocument();
  });

  it('計測中の区間は、終了時刻の代わりに「計測中」と表示する', async () => {
    renderWithGraphite(
      <DayTimeline
        segments={[segment({ isRunning: true, minutes: 42 })]}
        nowPosition={null}
        projects={projects}
        todayTotalMs={0}
      />
    );

    fireEvent.mouseOver(screen.getByTestId('timeline-segment'));

    expect(
      await screen.findByText('9:30 – 計測中 · 42 min')
    ).toBeInTheDocument();
  });

  it('見出しの右に今日の作業時間を h:mm で表示する', () => {
    renderWithGraphite(
      <DayTimeline
        segments={[]}
        nowPosition={null}
        projects={projects}
        todayTotalMs={(6 * 60 + 18) * 60_000}
      />
    );

    expect(screen.getByText('今日の作業時間')).toBeInTheDocument();
    expect(screen.getByText('6:18')).toBeInTheDocument();
  });
});
