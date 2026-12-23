#![no_std]

use soroban_sdk::{
    contract, contracterror, contractevent, contractimpl, contracttype, token, Address, Env, String,
    Vec,
};

const BPS_DENOMINATOR: i128 = 10_000;
const MAX_RECIPIENTS: u32 = 16;
const MAX_RECENT_SPLITS: u32 = 64;
const DAY_IN_LEDGERS: u32 = 17_280;
const BUMP_THRESHOLD: u32 = 30 * DAY_IN_LEDGERS;
const BUMP_TO: u32 = 120 * DAY_IN_LEDGERS;

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum Error {
    RuleExists = 1,
    RuleNotFound = 2,
    EmptyRecipients = 3,
    TooManyRecipients = 4,
    InvalidBps = 5,
    DuplicateRecipient = 6,
    InvalidAmount = 7,
    Unauthorized = 8,
    ZeroBps = 9,
    LabelTooLong = 10,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct SplitRecipient {
    pub address: Address,
    pub bps: u32,
    pub role: String,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct SplitRule {
    pub owner: Address,
    pub tenant_id: u32,
    pub rule_id: u32,
    pub muxed_id: u64,
    pub label: String,
    pub recipients: Vec<SplitRecipient>,
    pub active: bool,
    pub created_ledger: u32,
    pub updated_ledger: u32,
    pub total_routed: i128,
    pub split_count: u32,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Payout {
    pub address: Address,
    pub amount: i128,
    pub bps: u32,
    pub role: String,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct SplitRecord {
    pub muxed_id: u64,
    pub tenant_id: u32,
    pub rule_id: u32,
    pub payer: Address,
    pub token: Address,
    pub amount: i128,
    pub memo_ref: String,
    pub ledger: u32,
    pub timestamp: u64,
    pub payouts: Vec<Payout>,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct TenantStats {
    pub tenant_id: u32,
    pub total_routed: i128,
    pub split_count: u64,
    pub rule_count: u32,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct GlobalStats {
    pub total_routed: i128,
    pub split_count: u64,
    pub rule_count: u32,
    pub tenant_count: u32,
}

#[contracttype]
#[derive(Clone)]
pub enum DataKey {
    Stats,
    Rule(u64),
    RuleIndex,
    TenantIndex,
    TenantStats(u32),
    RecentSplits,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct RuleRegistered {
    #[topic]
    pub muxed_id: u64,
    #[topic]
    pub owner: Address,
    pub tenant_id: u32,
    pub rule_id: u32,
    pub label: String,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct RuleUpdated {
    #[topic]
    pub muxed_id: u64,
    #[topic]
    pub owner: Address,
    pub tenant_id: u32,
    pub rule_id: u32,
    pub label: String,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct SplitExecuted {
    #[topic]
    pub muxed_id: u64,
    #[topic]
    pub payer: Address,
    #[topic]
    pub token: Address,
    pub tenant_id: u32,
    pub rule_id: u32,
    pub amount: i128,
    pub memo_ref: String,
    pub recipient_count: u32,
}

#[contract]
pub struct SubRouteRouter;

#[contractimpl]
impl SubRouteRouter {
    /// Pack `(tenant_id, rule_id)` into the 64-bit CAP-0084 multiplexing identifier.
    pub fn pack_muxed_id(_env: Env, tenant_id: u32, rule_id: u32) -> u64 {
        pack_id(tenant_id, rule_id)
    }

    /// Unpack a 64-bit muxed ID into `(tenant_id, rule_id)`.
    pub fn unpack_muxed_id(_env: Env, muxed_id: u64) -> (u32, u32) {
        unpack_id(muxed_id)
    }

    pub fn register_rule(
        env: Env,
        owner: Address,
        tenant_id: u32,
        rule_id: u32,
        label: String,
        recipients: Vec<SplitRecipient>,
    ) -> Result<SplitRule, Error> {
        owner.require_auth();
        bump_instance(&env);

        validate_label(&label)?;
        validate_recipients(&recipients)?;

        let muxed_id = pack_id(tenant_id, rule_id);
        if env.storage().persistent().has(&DataKey::Rule(muxed_id)) {
            return Err(Error::RuleExists);
        }

        let ledger = env.ledger().sequence();
        let rule = SplitRule {
            owner: owner.clone(),
            tenant_id,
            rule_id,
            muxed_id,
            label: label.clone(),
            recipients,
            active: true,
            created_ledger: ledger,
            updated_ledger: ledger,
            total_routed: 0,
            split_count: 0,
        };

        env.storage()
            .persistent()
            .set(&DataKey::Rule(muxed_id), &rule);
        bump_persistent(&env, &DataKey::Rule(muxed_id));

        let mut index = read_rule_index(&env);
        index.push_back(muxed_id);
        env.storage().persistent().set(&DataKey::RuleIndex, &index);
        bump_persistent(&env, &DataKey::RuleIndex);

        let mut stats = read_stats(&env);
        stats.rule_count = stats.rule_count.saturating_add(1);

        let mut tenants = read_tenant_index(&env);
        if !contains_u32(&tenants, tenant_id) {
            tenants.push_back(tenant_id);
            env.storage()
                .persistent()
                .set(&DataKey::TenantIndex, &tenants);
            bump_persistent(&env, &DataKey::TenantIndex);
            stats.tenant_count = stats.tenant_count.saturating_add(1);
        }
        write_stats(&env, &stats);

        let mut tenant_stats = read_tenant_stats(&env, tenant_id);
        tenant_stats.rule_count = tenant_stats.rule_count.saturating_add(1);
        env.storage()
            .persistent()
            .set(&DataKey::TenantStats(tenant_id), &tenant_stats);
        bump_persistent(&env, &DataKey::TenantStats(tenant_id));

        RuleRegistered {
            muxed_id,
            owner,
            tenant_id,
            rule_id,
            label,
        }
        .publish(&env);

        Ok(rule)
    }

    pub fn update_rule(
        env: Env,
        owner: Address,
        tenant_id: u32,
        rule_id: u32,
        label: String,
        recipients: Vec<SplitRecipient>,
    ) -> Result<SplitRule, Error> {
        owner.require_auth();
        bump_instance(&env);

        validate_label(&label)?;
        validate_recipients(&recipients)?;

        let muxed_id = pack_id(tenant_id, rule_id);
        let mut rule = read_rule(&env, muxed_id)?;
        if rule.owner != owner {
            return Err(Error::Unauthorized);
        }

        rule.label = label.clone();
        rule.recipients = recipients;
        rule.updated_ledger = env.ledger().sequence();

        env.storage()
            .persistent()
            .set(&DataKey::Rule(muxed_id), &rule);
        bump_persistent(&env, &DataKey::Rule(muxed_id));

        RuleUpdated {
            muxed_id,
            owner,
            tenant_id,
            rule_id,
            label,
        }
        .publish(&env);

        Ok(rule)
    }

    pub fn route_payment(
        env: Env,
        payer: Address,
        token: Address,
        muxed_id: u64,
        amount: i128,
        memo_ref: String,
    ) -> Result<SplitRecord, Error> {
        payer.require_auth();
        bump_instance(&env);

        if amount <= 0 {
            return Err(Error::InvalidAmount);
        }

        let mut rule = read_rule(&env, muxed_id)?;
        if !rule.active {
            return Err(Error::RuleNotFound);
        }

        let token_client = token::TokenClient::new(&env, &token);
        let contract = env.current_contract_address();
        token_client.transfer(&payer, &contract, &amount);

        let payouts = distribute(&env, &token_client, &contract, &rule.recipients, amount)?;

        rule.total_routed = rule
            .total_routed
            .checked_add(amount)
            .ok_or(Error::InvalidAmount)?;
        rule.split_count = rule.split_count.saturating_add(1);
        env.storage()
            .persistent()
            .set(&DataKey::Rule(muxed_id), &rule);
        bump_persistent(&env, &DataKey::Rule(muxed_id));

        let mut stats = read_stats(&env);
        stats.total_routed = stats
            .total_routed
            .checked_add(amount)
            .ok_or(Error::InvalidAmount)?;
        stats.split_count = stats.split_count.saturating_add(1);
        write_stats(&env, &stats);

        let mut tenant_stats = read_tenant_stats(&env, rule.tenant_id);
        tenant_stats.total_routed = tenant_stats
            .total_routed
            .checked_add(amount)
            .ok_or(Error::InvalidAmount)?;
        tenant_stats.split_count = tenant_stats.split_count.saturating_add(1);
        env.storage()
            .persistent()
            .set(&DataKey::TenantStats(rule.tenant_id), &tenant_stats);
        bump_persistent(&env, &DataKey::TenantStats(rule.tenant_id));

        let record = SplitRecord {
            muxed_id,
            tenant_id: rule.tenant_id,
            rule_id: rule.rule_id,
            payer: payer.clone(),
            token: token.clone(),
            amount,
            memo_ref: memo_ref.clone(),
            ledger: env.ledger().sequence(),
            timestamp: env.ledger().timestamp(),
            payouts,
        };
        push_recent_split(&env, record.clone());

        SplitExecuted {
            muxed_id,
            payer,
            token,
            tenant_id: rule.tenant_id,
            rule_id: rule.rule_id,
            amount,
            memo_ref,
            recipient_count: rule.recipients.len(),
        }
        .publish(&env);

        Ok(record)
    }

    pub fn get_rule(env: Env, muxed_id: u64) -> Result<SplitRule, Error> {
        bump_instance(&env);
        read_rule(&env, muxed_id)
    }

    pub fn get_stats(env: Env) -> GlobalStats {
        bump_instance(&env);
        read_stats(&env)
    }

    pub fn get_tenant_stats(env: Env, tenant_id: u32) -> TenantStats {
        bump_instance(&env);
        read_tenant_stats(&env, tenant_id)
    }

    pub fn list_rules(env: Env, limit: u32) -> Vec<SplitRule> {
        bump_instance(&env);
        let index = read_rule_index(&env);
        let cap = if limit == 0 { 32 } else { limit.min(64) };
        let mut out = Vec::new(&env);
        let len = index.len();
        let start = if len > cap { len - cap } else { 0 };
        let mut i = start;
        while i < len {
            if let Some(muxed_id) = index.get(i) {
                if let Ok(rule) = read_rule(&env, muxed_id) {
                    out.push_back(rule);
                }
            }
            i += 1;
        }
        out
    }

    pub fn list_recent_splits(env: Env, limit: u32) -> Vec<SplitRecord> {
        bump_instance(&env);
        let recent = read_recent_splits(&env);
        let cap = if limit == 0 { 16 } else { limit.min(MAX_RECENT_SPLITS) };
        let mut out = Vec::new(&env);
        let len = recent.len();
        let start = if len > cap { len - cap } else { 0 };
        let mut i = start;
        while i < len {
            if let Some(record) = recent.get(i) {
                out.push_back(record);
            }
            i += 1;
        }
        out
    }
}

pub fn pack_id(tenant_id: u32, rule_id: u32) -> u64 {
    ((tenant_id as u64) << 32) | (rule_id as u64)
}

pub fn unpack_id(muxed_id: u64) -> (u32, u32) {
    ((muxed_id >> 32) as u32, muxed_id as u32)
}

fn validate_label(label: &String) -> Result<(), Error> {
    if label.len() > 64 {
        return Err(Error::LabelTooLong);
    }
    Ok(())
}

fn validate_recipients(recipients: &Vec<SplitRecipient>) -> Result<(), Error> {
    let len = recipients.len();
    if len == 0 {
        return Err(Error::EmptyRecipients);
    }
    if len > MAX_RECIPIENTS {
        return Err(Error::TooManyRecipients);
    }

    let mut total: u32 = 0;
    let mut i = 0;
    while i < len {
        let recipient = recipients.get(i).unwrap();
        if recipient.bps == 0 {
            return Err(Error::ZeroBps);
        }
        total = total.checked_add(recipient.bps).ok_or(Error::InvalidBps)?;

        let mut j = i + 1;
        while j < len {
            let other = recipients.get(j).unwrap();
            if recipient.address == other.address {
                return Err(Error::DuplicateRecipient);
            }
            j += 1;
        }
        i += 1;
    }

    if total != 10_000 {
        return Err(Error::InvalidBps);
    }
    Ok(())
}

fn distribute(
    env: &Env,
    token_client: &token::TokenClient,
    contract: &Address,
    recipients: &Vec<SplitRecipient>,
    amount: i128,
) -> Result<Vec<Payout>, Error> {
    let len = recipients.len();
    let mut payouts = Vec::new(env);
    let mut allocated: i128 = 0;

    // Primary recipient is index 0 and absorbs rounding dust so the split
    // always conserves `amount`.
    let mut i = 1;
    while i < len {
        let recipient = recipients.get(i).unwrap();
        let share = amount
            .checked_mul(recipient.bps as i128)
            .ok_or(Error::InvalidAmount)?
            / BPS_DENOMINATOR;
        allocated = allocated.checked_add(share).ok_or(Error::InvalidAmount)?;
        if share > 0 {
            token_client.transfer(contract, &recipient.address, &share);
        }
        payouts.push_back(Payout {
            address: recipient.address,
            amount: share,
            bps: recipient.bps,
            role: recipient.role,
        });
        i += 1;
    }

    let primary = recipients.get(0).unwrap();
    let primary_share = amount.checked_sub(allocated).ok_or(Error::InvalidAmount)?;
    if primary_share > 0 {
        token_client.transfer(contract, &primary.address, &primary_share);
    }

    // Rebuild payouts with the primary first so receipts match rule order.
    let mut ordered = Vec::new(env);
    ordered.push_back(Payout {
        address: primary.address,
        amount: primary_share,
        bps: primary.bps,
        role: primary.role,
    });
    let mut k = 0;
    while k < payouts.len() {
        ordered.push_back(payouts.get(k).unwrap());
        k += 1;
    }
    Ok(ordered)
}

fn read_rule(env: &Env, muxed_id: u64) -> Result<SplitRule, Error> {
    env.storage()
        .persistent()
        .get(&DataKey::Rule(muxed_id))
        .ok_or(Error::RuleNotFound)
}

fn read_stats(env: &Env) -> GlobalStats {
    env.storage()
        .instance()
        .get(&DataKey::Stats)
        .unwrap_or(GlobalStats {
            total_routed: 0,
            split_count: 0,
            rule_count: 0,
            tenant_count: 0,
        })
}

fn write_stats(env: &Env, stats: &GlobalStats) {
    env.storage().instance().set(&DataKey::Stats, stats);
}

fn read_rule_index(env: &Env) -> Vec<u64> {
    env.storage()
        .persistent()
        .get(&DataKey::RuleIndex)
        .unwrap_or(Vec::new(env))
}

fn read_tenant_index(env: &Env) -> Vec<u32> {
    env.storage()
        .persistent()
        .get(&DataKey::TenantIndex)
        .unwrap_or(Vec::new(env))
}

fn read_tenant_stats(env: &Env, tenant_id: u32) -> TenantStats {
    env.storage()
        .persistent()
        .get(&DataKey::TenantStats(tenant_id))
        .unwrap_or(TenantStats {
            tenant_id,
            total_routed: 0,
            split_count: 0,
            rule_count: 0,
        })
}

fn read_recent_splits(env: &Env) -> Vec<SplitRecord> {
    env.storage()
        .persistent()
        .get(&DataKey::RecentSplits)
        .unwrap_or(Vec::new(env))
}

fn push_recent_split(env: &Env, record: SplitRecord) {
    let mut recent = read_recent_splits(env);
    recent.push_back(record);
    while recent.len() > MAX_RECENT_SPLITS {
        recent.pop_front();
    }
    env.storage()
        .persistent()
        .set(&DataKey::RecentSplits, &recent);
    bump_persistent(env, &DataKey::RecentSplits);
}

fn contains_u32(values: &Vec<u32>, needle: u32) -> bool {
    let mut i = 0;
    while i < values.len() {
        if values.get(i).unwrap() == needle {
            return true;
        }
        i += 1;
    }
    false
}

fn bump_instance(env: &Env) {
    env.storage()
        .instance()
        .extend_ttl(BUMP_THRESHOLD, BUMP_TO);
}

fn bump_persistent(env: &Env, key: &DataKey) {
    env.storage()
        .persistent()
        .extend_ttl(key, BUMP_THRESHOLD, BUMP_TO);
}

mod test;
