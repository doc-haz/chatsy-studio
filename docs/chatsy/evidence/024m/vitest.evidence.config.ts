import baseConfig from '../../../../vitest.config'

const projects = (baseConfig as any).test?.projects ?? []
const mainProject = projects.find((project: any) => project?.test?.name === 'main')

if (!mainProject) {
  throw new Error('The repository main Vitest project could not be found')
}

export default {
  ...baseConfig,
  test: {
    ...(baseConfig as any).test,
    projects: [
      {
        ...mainProject,
        test: {
          ...mainProject.test,
          name: 'audit024m',
          include: ['docs/chatsy/evidence/024m/**/*.test.ts']
        }
      }
    ]
  }
}
