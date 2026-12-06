// src/utils/colorUtils.ts

import { Project } from '../types';

// プロジェクトの色パレット
export const PROJECT_COLORS = [
  '#7C78F0', // インディゴ（アクセント系）
  '#22B893', // ティール
  '#E9970F', // アンバー
  '#3D9FE8', // スカイ
  '#D9669B', // ローズ
  '#8FA83A', // オリーブ
  '#A77DE6', // ラベンダー
  '#1FA8B8', // シアン
  '#D97A4A', // テラコッタ
  '#6E8BA8', // スレート
];

// 色を保存していないプロジェクトに、なるべく重複しない色を割り当てる。
// 保存済みの色は予約扱いにし、アクティブなプロジェクトを先に埋めることで、
// パレットが足りないときの重複がアーカイブ済み側に寄るようにする。
const assignColors = (projects: Project[]): Map<string, string> => {
  const assigned = new Map<string, string>();
  const used = new Set<string>();
  projects.forEach((p) => {
    if (p.color) {
      assigned.set(p.id, p.color);
      used.add(p.color);
    }
  });

  const unsaved = projects.filter((p) => !p.color);
  const ordered = [
    ...unsaved.filter((p) => !p.isArchived),
    ...unsaved.filter((p) => p.isArchived),
  ];
  ordered.forEach((p, i) => {
    const color =
      PROJECT_COLORS.find((c) => !used.has(c)) ??
      PROJECT_COLORS[i % PROJECT_COLORS.length];
    assigned.set(p.id, color);
    used.add(color);
  });
  return assigned;
};

// プロジェクトIDと色のマッピングを管理するクラス
export class ProjectColorManager {
  private static instance: ProjectColorManager;
  private colorMap: Map<string, string> = new Map();

  private constructor() {}

  public static getInstance(): ProjectColorManager {
    if (!ProjectColorManager.instance) {
      ProjectColorManager.instance = new ProjectColorManager();
    }
    return ProjectColorManager.instance;
  }

  // プロジェクトリストから色のマッピングを初期化（保存された色を優先する）
  public initializeColors(projects: Project[]): void {
    this.colorMap = assignColors(projects);
  }

  // 新しいプロジェクト用に、既存のプロジェクトとかぶらない色を選ぶ。
  // 全色使用済みなら、せめてアクティブなプロジェクトとはかぶらない色を選ぶ
  public pickUnusedColor(projects: Project[]): string {
    const assigned = assignColors(projects);
    const used = new Set(assigned.values());
    const usedByActive = new Set(
      projects.filter((p) => !p.isArchived).map((p) => assigned.get(p.id))
    );
    return (
      PROJECT_COLORS.find((c) => !used.has(c)) ??
      PROJECT_COLORS.find((c) => !usedByActive.has(c)) ??
      PROJECT_COLORS[projects.length % PROJECT_COLORS.length]
    );
  }

  // プロジェクトIDから色を取得
  public getColorById(projectId: string): string {
    return this.colorMap.get(projectId) || '#CCCCCC'; // デフォルト色
  }

  // プロジェクト名から色を取得（プロジェクトリストが必要）
  public getColorByName(projectName: string, projects: Project[]): string {
    const project = projects.find((p) => p.name === projectName);
    return project ? this.getColorById(project.id) : '#CCCCCC';
  }
}

export const projectColorManager = ProjectColorManager.getInstance();
