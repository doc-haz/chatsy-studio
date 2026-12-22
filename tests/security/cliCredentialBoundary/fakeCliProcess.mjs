import fs from 'node:fs'
import path from 'node:path'

const args = process.argv.slice(2)
const recordPath = process.env.CLI_BOUNDARY_RECORD
if (recordPath) {
  fs.mkdirSync(path.dirname(recordPath), { recursive: true })
  fs.appendFileSync(
    recordPath,
    `${JSON.stringify({
      argv: process.argv,
      args,
      env: process.env
    })}\n`,
    'utf8'
  )
}

const joined = args.join(' ')
if (joined.includes('status') && args.includes('--json')) {
  process.stdout.write(
    `${JSON.stringify({ loggedIn: true, email: 'fixture@example.invalid', orgId: 'fixture-org' })}\n`
  )
  process.exit(0)
}
if (joined.includes('login')) {
  if (args.includes('--with-api-key')) {
    process.stdin.resume()
    process.stdin.on('end', () => process.exit(0))
  } else {
    process.exit(0)
  }
} else {
  process.stdout.write('fixture-cli-ready\n')
}
