import React from 'react';
import { screen, fireEvent, within } from '@testing-library/react';
import { renderWithGraphite } from '../../../test-helpers/render-with-graphite';
import { WeekShareCard } from '../WeekShareCard';
import { WeekShares } from '../../../utils/analytics';
import { Project } from '../../../types';

const project = (id: string, name: string, monthlyCapacity = 0.3): Project => ({
  id,
  name,
  description: '',
  monthlyCapacity,
  isArchived: false,
  createdAt: '',
  updatedAt: '',
});

const projects = [project('p1', '案件A'), project('p2', '学習', 0)];

const week: WeekShares = {
  start: new Date(2026, 10, 30),
  end: new Date(2026, 11, 6),
  totalHours: 12.5,
  rows: [
    { projectId: 'p1', hours: 10, share: 0.8 },
    { projectId: 'p2', hours: 2.5, share: 0.2 },
  ],
};

describe('WeekShareCard', () => {
  it('週の期間と合計時間、プロジェクトごとの割合を大きい順に出す', () => {
    renderWithGraphite(<WeekShareCard week={week} projects={projects} />);

    expect(screen.getByText('11/30 – 12/6')).toBeInTheDocument();
    expect(screen.getByTestId('week-share-center')).toHaveTextContent('12.5h');
    const rows = screen.getAllByTestId('week-share-row');
    expect(rows.map((r) => r.textContent)).toEqual(['案件A80%', '学習20%']);
  });

  it('ドーナツの区切りにホバーすると、中央にそのプロジェクトの割合と時間を出す', () => {
    renderWithGraphite(<WeekShareCard week={week} projects={projects} />);
    const center = screen.getByTestId('week-share-center');
    const [, second] = screen.getAllByTestId('week-share-segment');

    fireEvent.mouseEnter(second);
    expect(center).toHaveTextContent('学習');
    expect(center).toHaveTextContent('20%');
    expect(center).toHaveTextContent('2.5h');

    fireEvent.mouseLeave(second);
    expect(center).toHaveTextContent('12.5h');
  });

  it('凡例の行にホバーしても同じように中央に出す', () => {
    renderWithGraphite(<WeekShareCard week={week} projects={projects} />);
    const [first] = screen.getAllByTestId('week-share-row');

    fireEvent.mouseEnter(first);

    expect(
      within(screen.getByTestId('week-share-center')).getByText('80%')
    ).toBeInTheDocument();
  });

  it('今週の記録がなければ、その旨を出す', () => {
    renderWithGraphite(
      <WeekShareCard
        week={{ ...week, totalHours: 0, rows: [] }}
        projects={projects}
      />
    );

    expect(screen.getByText('今週の記録はまだありません')).toBeInTheDocument();
    expect(screen.queryByTestId('week-share-segment')).toBeNull();
  });
});
