import apiClient from './api';

export const reportService = {
  /**
   * GET /api/report/export
   * Downloads the Excel executive report as a binary stream.
   * Triggers a browser file download.
   */
  downloadReport: async (): Promise<void> => {
    const response = await apiClient.get('/api/report/export', {
      responseType: 'blob',
    });

    const blob = new Blob([response.data], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });

    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'PROJECT_ATLAS_EXECUTIVE_REPORT.xlsx';
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
  },
};
