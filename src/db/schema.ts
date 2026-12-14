import {
  boolean,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

export const users = pgTable(
  'users',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    email: text('email').notNull().unique(),
    name: text('name').notNull(),
    passwordHash: text('password_hash').notNull(),
    role: text('role', { enum: ['user', 'researcher', 'admin'] })
      .notNull()
      .default('user'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('users_email_idx').on(table.email)],
);

export const consentRecords = pgTable(
  'consent_records',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    purpose: text('purpose', {
      enum: ['terms_privacy', 'birth_data_processing', 'educational_analytics'],
    }).notNull(),
    policyVersion: text('policy_version').notNull(),
    granted: boolean('granted').notNull(),
    grantedAt: timestamp('granted_at', { withTimezone: true }).defaultNow().notNull(),
    withdrawnAt: timestamp('withdrawn_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('consent_user_purpose_idx').on(table.userId, table.purpose)],
);

export const birthProfiles = pgTable(
  'birth_profiles',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .unique()
      .references(() => users.id, { onDelete: 'cascade' }),
    birthDate: text('birth_date').notNull(),
    birthTime: text('birth_time'),
    timeCertainty: text('time_certainty', { enum: ['exact', 'approximate', 'unknown'] }).notNull(),
    birthPlace: text('birth_place').notNull(),
    latitude: doublePrecision('latitude').notNull(),
    longitude: doublePrecision('longitude').notNull(),
    timezone: text('timezone').notNull(),
    timezoneConfirmed: boolean('timezone_confirmed').notNull().default(false),
    notes: text('notes'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('birth_profiles_user_idx').on(table.userId)],
);

export const auditEvents = pgTable(
  'audit_events',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    actorUserId: uuid('actor_user_id'),
    action: text('action').notNull(),
    resourceType: text('resource_type').notNull(),
    resourceId: text('resource_id'),
    outcome: text('outcome', { enum: ['success', 'denied', 'error'] }).notNull(),
    metadataJson: jsonb('metadata_json').$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('audit_actor_idx').on(table.actorUserId),
    index('audit_created_idx').on(table.createdAt),
  ],
);

export const astrologyCalculations = pgTable(
  'astrology_calculations',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    birthProfileId: uuid('birth_profile_id')
      .notNull()
      .references(() => birthProfiles.id, { onDelete: 'cascade' }),
    engineName: text('engine_name').notNull(),
    engineVersion: text('engine_version').notNull(),
    settingsJson: jsonb('settings_json').$type<Record<string, unknown>>().notNull(),
    inputSnapshotHash: text('input_snapshot_hash').notNull(),
    outputJson: jsonb('output_json').$type<Record<string, unknown>>().notNull(),
    warningsJson: jsonb('warnings_json').$type<string[]>().notNull().default([]),
    calculatedAt: timestamp('calculated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('astrology_calc_user_idx').on(table.userId),
    index('astrology_calc_hash_idx').on(table.inputSnapshotHash),
  ],
);

export const muhurtaRuleSets = pgTable('muhurta_rule_sets', {
  id: uuid('id').defaultRandom().primaryKey(),
  version: text('version').notNull().unique(),
  name: text('name').notNull(),
  rationale: text('rationale').notNull(),
  rulesJson: jsonb('rules_json').$type<Record<string, unknown>>().notNull(),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const marketInstruments = pgTable(
  'market_instruments',
  {
    id: text('id').primaryKey(),
    symbol: text('symbol').notNull().unique(),
    name: text('name').notNull(),
    exchange: text('exchange', { enum: ['NSE', 'BSE'] }).notNull(),
    sector: text('sector').notNull(),
    currency: text('currency').notNull().default('INR'),
    isSynthetic: boolean('is_synthetic').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('market_instruments_symbol_idx').on(table.symbol)],
);

export const indicatorSnapshots = pgTable(
  'indicator_snapshots',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    instrumentId: text('instrument_id')
      .notNull()
      .references(() => marketInstruments.id, { onDelete: 'cascade' }),
    provider: text('provider').notNull(),
    dataStatus: text('data_status', { enum: ['SIMULATED', 'DELAYED', 'LIVE'] }).notNull(),
    parametersJson: jsonb('parameters_json').$type<Record<string, unknown>>().notNull(),
    valuesJson: jsonb('values_json').$type<Record<string, unknown>>().notNull(),
    dataTimestamp: timestamp('data_timestamp', { withTimezone: true }).notNull(),
    computedAt: timestamp('computed_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('indicator_snapshots_inst_idx').on(table.instrumentId)],
);

export const researchExperiments = pgTable(
  'research_experiments',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    title: text('title').notNull(),
    hypothesis: text('hypothesis').notNull(),
    datasetId: text('dataset_id').notNull(),
    datasetVersion: text('dataset_version').notNull(),
    ruleVersion: text('rule_version').notNull(),
    codeVersion: text('code_version').notNull(),
    featureGroup: text('feature_group', {
      enum: ['astrology_only', 'market_only', 'combined'],
    }).notNull(),
    createdByUserId: uuid('created_by_user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('research_exp_creator_idx').on(table.createdByUserId)],
);

export const experimentRuns = pgTable(
  'experiment_runs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    experimentId: uuid('experiment_id')
      .notNull()
      .references(() => researchExperiments.id, { onDelete: 'cascade' }),
    instrumentId: text('instrument_id').notNull(),
    splitConfigJson: jsonb('split_config_json').$type<Record<string, unknown>>().notNull(),
    costModelJson: jsonb('cost_model_json').$type<Record<string, unknown>>().notNull(),
    metricsJson: jsonb('metrics_json').$type<Record<string, unknown>>().notNull(),
    label: text('label').notNull().default('EXPERIMENTAL AND NOT VALIDATED'),
    warningsJson: jsonb('warnings_json').$type<string[]>().notNull().default([]),
    executedAt: timestamp('executed_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('experiment_runs_exp_idx').on(table.experimentId)],
);

export const aiExplanations = pgTable(
  'ai_explanations',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id').references(() => users.id, { onDelete: 'set null' }),
    promptVersion: text('prompt_version').notNull(),
    modelId: text('model_id').notNull(),
    providerName: text('provider_name').notNull(),
    inputType: text('input_type', {
      enum: ['market_indicators', 'astrology_chart', 'combined_educational'],
    }).notNull(),
    inputRefIdsJson: jsonb('input_ref_ids_json').$type<Record<string, unknown>>().notNull(),
    structuredOutputJson: jsonb('structured_output_json').$type<Record<string, unknown>>(),
    validationPassed: boolean('validation_passed').notNull(),
    rejectionReason: text('rejection_reason'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('ai_explanations_user_idx').on(table.userId)],
);

export const paperAccounts = pgTable('paper_accounts', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id')
    .notNull()
    .unique()
    .references(() => users.id, { onDelete: 'cascade' }),
  cashBalanceInr: doublePrecision('cash_balance_inr').notNull().default(1000000),
  currency: text('currency').notNull().default('INR'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const paperPositions = pgTable(
  'paper_positions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    accountId: uuid('account_id')
      .notNull()
      .references(() => paperAccounts.id, { onDelete: 'cascade' }),
    instrumentId: text('instrument_id').notNull(),
    symbol: text('symbol').notNull(),
    quantity: integer('quantity').notNull(),
    averagePriceInr: doublePrecision('average_price_inr').notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('paper_positions_acct_inst_uniq').on(table.accountId, table.instrumentId),
  ],
);

export const paperOrders = pgTable(
  'paper_orders',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    accountId: uuid('account_id')
      .notNull()
      .references(() => paperAccounts.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    idempotencyKey: text('idempotency_key').notNull(),
    instrumentId: text('instrument_id').notNull(),
    symbol: text('symbol').notNull(),
    side: text('side', { enum: ['BUY', 'SELL'] }).notNull(),
    orderType: text('order_type', { enum: ['MARKET', 'LIMIT'] }).notNull(),
    quantity: integer('quantity').notNull(),
    filledQuantity: integer('filled_quantity').notNull().default(0),
    limitPriceInr: doublePrecision('limit_price_inr'),
    status: text('status', {
      enum: [
        'created',
        'accepted',
        'partially_filled',
        'filled',
        'rejected',
        'cancelled',
        'expired',
      ],
    }).notNull(),
    rejectionReason: text('rejection_reason'),
    estimatedChargesNote: text('estimated_charges_note').notNull(),
    userConfirmed: boolean('user_confirmed').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('paper_orders_acct_idem_uniq').on(table.accountId, table.idempotencyKey),
    index('paper_orders_user_idx').on(table.userId),
  ],
);

export const paperTrades = pgTable(
  'paper_trades',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    orderId: uuid('order_id')
      .notNull()
      .references(() => paperOrders.id, { onDelete: 'cascade' }),
    accountId: uuid('account_id')
      .notNull()
      .references(() => paperAccounts.id, { onDelete: 'cascade' }),
    instrumentId: text('instrument_id').notNull(),
    symbol: text('symbol').notNull(),
    side: text('side', { enum: ['BUY', 'SELL'] }).notNull(),
    quantity: integer('quantity').notNull(),
    executionPriceInr: doublePrecision('execution_price_inr').notNull(),
    estimatedFeeInr: doublePrecision('estimated_fee_inr').notNull(),
    estimatedSlippageBps: doublePrecision('estimated_slippage_bps').notNull(),
    executedAt: timestamp('executed_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('paper_trades_acct_idx').on(table.accountId)],
);

export const brokerConnections = pgTable(
  'broker_connections',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    brokerCode: text('broker_code').notNull(),
    mode: text('mode', { enum: ['mock'] })
      .notNull()
      .default('mock'),
    status: text('status', { enum: ['mock_linked', 'disconnected'] })
      .notNull()
      .default('mock_linked'),
    scopesJson: jsonb('scopes_json').$type<string[]>().notNull().default([]),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('broker_conn_user_idx').on(table.userId)],
);

export type UserRow = typeof users.$inferSelect;
export type ConsentRecordRow = typeof consentRecords.$inferSelect;
export type BirthProfileRow = typeof birthProfiles.$inferSelect;
export type AuditEventRow = typeof auditEvents.$inferSelect;
export type AstrologyCalculationRow = typeof astrologyCalculations.$inferSelect;
export type MuhurtaRuleSetRow = typeof muhurtaRuleSets.$inferSelect;
export type MarketInstrumentRow = typeof marketInstruments.$inferSelect;
export type IndicatorSnapshotRow = typeof indicatorSnapshots.$inferSelect;
export type ResearchExperimentRow = typeof researchExperiments.$inferSelect;
export type ExperimentRunRow = typeof experimentRuns.$inferSelect;
export type AIExplanationRow = typeof aiExplanations.$inferSelect;
export type PaperAccountRow = typeof paperAccounts.$inferSelect;
export type PaperPositionRow = typeof paperPositions.$inferSelect;
export type PaperOrderRow = typeof paperOrders.$inferSelect;
export type PaperTradeRow = typeof paperTrades.$inferSelect;
export type BrokerConnectionRow = typeof brokerConnections.$inferSelect;
