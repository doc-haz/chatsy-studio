export const relocationLocales = {
  en: {
    translation: {
      relocation: {
        title: 'Data Directory Migration',
        preparing: 'Preparing migration...',
        copying: 'Copying data...',
        committing: 'Saving new data directory...',
        completed: {
          title: 'Migration complete',
          description: 'Restart CHATSY STUDIO to use the new data directory.'
        },
        failed: {
          title: 'Migration failed',
          description: 'CHATSY STUDIO will keep using the previous data directory.'
        },
        restart_success: 'Restart CHATSY STUDIO',
        restart_failure: 'Continue with Previous Directory',
        from: 'Current directory',
        to: 'New directory'
      }
    }
  },
  'es-MX': {
    translation: {
      relocation: {
        title: 'Migración del directorio de datos',
        preparing: 'Preparando la migración...',
        copying: 'Copiando datos...',
        committing: 'Guardando el nuevo directorio de datos...',
        completed: {
          title: 'Migración completada',
          description: 'Reinicia CHATSY STUDIO para usar el nuevo directorio de datos.'
        },
        failed: {
          title: 'Migración fallida',
          description: 'CHATSY STUDIO seguirá usando el directorio de datos anterior.'
        },
        restart_success: 'Reiniciar CHATSY STUDIO',
        restart_failure: 'Continuar con el directorio anterior',
        from: 'Directorio actual',
        to: 'Nuevo directorio'
      }
    }
  },
  'zh-CN': {
    translation: {
      relocation: {
        title: '数据目录迁移',
        preparing: '正在准备迁移...',
        copying: '正在复制数据...',
        committing: '正在保存新的数据目录...',
        completed: {
          title: '迁移完成',
          description: '请重启 CHATSY STUDIO 以使用新的数据目录。'
        },
        failed: {
          title: '迁移失败',
          description: 'CHATSY STUDIO 将继续使用原数据目录。'
        },
        restart_success: '重启 CHATSY STUDIO',
        restart_failure: '继续使用原数据目录',
        from: '当前目录',
        to: '新目录'
      }
    }
  },
  'zh-TW': {
    translation: {
      relocation: {
        title: '資料目錄遷移',
        preparing: '正在準備遷移...',
        copying: '正在複製資料...',
        committing: '正在儲存新的資料目錄...',
        completed: {
          title: '遷移完成',
          description: '請重新啟動 CHATSY STUDIO 以使用新的資料目錄。'
        },
        failed: {
          title: '遷移失敗',
          description: 'CHATSY STUDIO 將繼續使用原資料目錄。'
        },
        restart_success: '重新啟動 CHATSY STUDIO',
        restart_failure: '繼續使用原資料目錄',
        from: '目前目錄',
        to: '新目錄'
      }
    }
  }
} as const
