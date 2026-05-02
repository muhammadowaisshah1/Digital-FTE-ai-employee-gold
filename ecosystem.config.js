// ================================================================
// ecosystem.config.js  —  AI Employee Gold Tier
// PM2 process manager configuration
//
// Start:   pm2 start ecosystem.config.js
// Stop:    pm2 stop all
// Status:  pm2 status
// Logs:    pm2 logs
// Monitor: pm2 monit
// ================================================================

const BASE  = 'D:/Digital_FTEs/Gold Tier';
const VAULT = `${BASE}/AI_Employee_Vault`;
const LOGS  = `${BASE}/pm2-logs`;

// Shared env for all watchers
const commonEnv = {
  VAULT_PATH:  VAULT,
  GMAIL_CREDS: `${BASE}/credentials.json`,
  GMAIL_TOKEN: `${BASE}/token.json`,
  DRY_RUN:     'false',  // Enable LIVE mode for approval workflow
};

module.exports = {
  apps: [

    // ------------------------------------------------------------------
    // 1. Orchestrator — master task processor
    // ------------------------------------------------------------------
    {
      name:               'orchestrator',
      script:             'orchestrator.py',
      interpreter:        'python',
      args:               '--live',  // Enable LIVE mode (approval workflow)
      cwd:                BASE,
      instances:          1,
      autorestart:        true,
      watch:              false,
      max_memory_restart: '500M',
      restart_delay:      5000,         // wait 5s before restarting
      env:                commonEnv,
      error_file:         `${LOGS}/orchestrator-error.log`,
      out_file:           `${LOGS}/orchestrator-out.log`,
      log_date_format:    'YYYY-MM-DD HH:mm:ss',
    },

    // ------------------------------------------------------------------
    // 2. Gmail Watcher — reads inbox every 120s, creates Needs_Action files
    // ------------------------------------------------------------------
    {
      name:               'gmail-watcher',
      script:             'gmail_watcher.py',
      interpreter:        'python',
      cwd:                BASE,
      instances:          1,
      autorestart:        true,
      watch:              false,
      max_memory_restart: '300M',
      restart_delay:      5000,
      env:                commonEnv,
      error_file:         `${LOGS}/gmail-error.log`,
      out_file:           `${LOGS}/gmail-out.log`,
      log_date_format:    'YYYY-MM-DD HH:mm:ss',
    },

    // ------------------------------------------------------------------
    // 3. WhatsApp Watcher — monitors WhatsApp Web via Playwright
    // ------------------------------------------------------------------
    {
      name:               'whatsapp-watcher',
      script:             'whatsapp_watcher.py',
      interpreter:        'python',
      cwd:                BASE,
      instances:          1,
      autorestart:        true,
      watch:              false,
      max_memory_restart: '600M',       // Playwright browser = more RAM
      restart_delay:      10000,        // 10s delay — Playwright needs time to init
      env: {
        VAULT_PATH:             VAULT,
        WHATSAPP_SESSION_PATH:  `${BASE}/.whatsapp_session`,
      },
      error_file:         `${LOGS}/whatsapp-error.log`,
      out_file:           `${LOGS}/whatsapp-out.log`,
      log_date_format:    'YYYY-MM-DD HH:mm:ss',
    },

    // ------------------------------------------------------------------
    // 4. LinkedIn Watcher — monitors LinkedIn notifications via Playwright
    // ------------------------------------------------------------------
    {
      name:               'linkedin-watcher',
      script:             'linkedin_watcher.py',
      interpreter:        'python',
      cwd:                BASE,
      instances:          1,
      autorestart:        true,
      watch:              false,
      max_memory_restart: '600M',
      restart_delay:      10000,
      env: {
        VAULT_PATH:            VAULT,
        LINKEDIN_SESSION_PATH: `${BASE}/.linkedin_session`,
      },
      error_file:         `${LOGS}/linkedin-watcher-error.log`,
      out_file:           `${LOGS}/linkedin-watcher-out.log`,
      log_date_format:    'YYYY-MM-DD HH:mm:ss',
    },

    // ------------------------------------------------------------------
    // 5. LinkedIn Poster — runs every 2 hours, posts drafts, then exits
    //    autorestart: false  ->  PM2 won't loop it; cron_restart fires it
    //    To go live: change LINKEDIN_DRY_RUN to 'false'
    // ------------------------------------------------------------------
    {
      name:               'linkedin-poster',
      script:             'linkedin_poster.py',
      interpreter:        'python',
      cwd:                BASE,
      instances:          1,
      autorestart:        false,        // don't restart on normal exit
      watch:              false,
      max_memory_restart: '400M',
      cron_restart:       '*/2 * * * *', // every 2 minutes
      env: {
        VAULT_PATH:            VAULT,
        LINKEDIN_SESSION_PATH: `${BASE}/.linkedin_session`,
        LINKEDIN_EMAIL:        process.env.LINKEDIN_EMAIL,
        LINKEDIN_PASSWORD:     process.env.LINKEDIN_PASSWORD,
        LINKEDIN_DRY_RUN:      'false',  // set to 'false' when ready to post live
      },
      error_file:         `${LOGS}/linkedin-poster-error.log`,
      out_file:           `${LOGS}/linkedin-poster-out.log`,
      log_date_format:    'YYYY-MM-DD HH:mm:ss',
    },

    // ------------------------------------------------------------------
    // 6. Approval Handler — watches Pending_Approval / Approved / Rejected
    // ------------------------------------------------------------------
    {
      name:               'approval-handler',
      script:             'approval_handler.py',
      interpreter:        'python',
      args:               '--live',  // Enable LIVE mode (execute approved tasks)
      cwd:                BASE,
      instances:          1,
      autorestart:        true,
      watch:              false,
      max_memory_restart: '200M',
      restart_delay:      5000,
      env:                commonEnv,
      error_file:         `${LOGS}/approval-error.log`,
      out_file:           `${LOGS}/approval-out.log`,
      log_date_format:    'YYYY-MM-DD HH:mm:ss',
    },

    // ------------------------------------------------------------------
    // 7. Health Check — runs every 5 minutes (Gold Tier PDF Section 7)
    //    Checks: PM2 processes, disk/memory/CPU, external services, queues
    //    Auto-restarts downed processes + drains queue on service restore
    // ------------------------------------------------------------------
    {
      name:               'health-check',
      script:             'health_check.py',
      interpreter:        'python',
      args:               '--loop --interval 300',  // check every 5 minutes
      cwd:                BASE,
      instances:          1,
      autorestart:        true,
      watch:              false,
      max_memory_restart: '200M',
      restart_delay:      5000,
      env: {
        ...commonEnv,
        BASE_DIR: BASE,
      },
      error_file:         `${LOGS}/health-check-error.log`,
      out_file:           `${LOGS}/health-check-out.log`,
      log_date_format:    'YYYY-MM-DD HH:mm:ss',
    },

    // ------------------------------------------------------------------
    // 8. Log Rotation — runs daily at midnight (Gold Tier PDF Section 6.3)
    //    Compresses logs >7 days, deletes >90 days, truncates rolling logs
    // ------------------------------------------------------------------
    {
      name:               'log-rotation',
      script:             'log_rotation.py',
      interpreter:        'python',
      cwd:                BASE,
      instances:          1,
      autorestart:        false,        // don't restart on normal exit
      watch:              false,
      max_memory_restart: '200M',
      cron_restart:       '0 0 * * *',  // midnight every day
      env: {
        ...commonEnv,
        BASE_DIR: BASE,
      },
      error_file:         `${LOGS}/log-rotation-error.log`,
      out_file:           `${LOGS}/log-rotation-out.log`,
      log_date_format:    'YYYY-MM-DD HH:mm:ss',
    },

    // ------------------------------------------------------------------
    // 9. Log Analytics — runs daily at 00:05 (after rotation completes)
    //    Generates daily_summary_YYYY-MM-DD.md in /Analytics/
    // ------------------------------------------------------------------
    {
      name:               'log-analytics',
      script:             'log_analytics.py',
      interpreter:        'python',
      cwd:                BASE,
      instances:          1,
      autorestart:        false,
      watch:              false,
      max_memory_restart: '200M',
      cron_restart:       '5 0 * * *',  // 00:05 daily (after rotation)
      env: {
        ...commonEnv,
        BASE_DIR: BASE,
      },
      error_file:         `${LOGS}/log-analytics-error.log`,
      out_file:           `${LOGS}/log-analytics-out.log`,
      log_date_format:    'YYYY-MM-DD HH:mm:ss',
    },

    // ------------------------------------------------------------------
    // 10. CEO Briefing — runs every Sunday at 18:00 UTC (11 PM PKT)
    //     Generates weekly CEO briefing in /CEO_Briefings/
    // ------------------------------------------------------------------
    {
      name:               'ceo-briefing',
      script:             'ceo_briefing_generator.py',
      interpreter:        'python',
      cwd:                `${BASE}/CEO_Briefings`,
      instances:          1,
      autorestart:        false,
      watch:              false,
      max_memory_restart: '300M',
      cron_restart:       '0 18 * * 0',  // Sunday 6 PM UTC = 11 PM PKT
      env: {
        ...commonEnv,
        BASE_DIR: BASE,
        ODOO_URL:      process.env.ODOO_URL      || 'http://localhost:8069',
        ODOO_DB:       process.env.ODOO_DB       || 'ai_employee_accounting',
        ODOO_USERNAME: process.env.ODOO_USERNAME,
        ODOO_PASSWORD: process.env.ODOO_PASSWORD,
      },
      error_file:         `${LOGS}/ceo-briefing-error.log`,
      out_file:           `${LOGS}/ceo-briefing-out.log`,
      log_date_format:    'YYYY-MM-DD HH:mm:ss',
    },

  ],
};
