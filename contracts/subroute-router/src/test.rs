#![cfg(test)]

use super::*;
use soroban_sdk::{
    testutils::{Address as _, MockAuth, MockAuthInvoke},
    token::{StellarAssetClient, TokenClient},
    vec, Address, Env, IntoVal, String,
};

fn setup() -> (Env, Address, SubRouteRouterClient<'static>) {
    let env = Env::default();
    env.mock_all_auths();
    let contract_id = env.register(SubRouteRouter, ());
    let client = SubRouteRouterClient::new(&env, &contract_id);
    (env, contract_id, client)
}

fn recipient(env: &Env, bps: u32, role: &str) -> SplitRecipient {
    SplitRecipient {
        address: Address::generate(env),
        bps,
        role: String::from_str(env, role),
    }
}

fn three_way(env: &Env) -> Vec<SplitRecipient> {
    vec![
        env,
        recipient(env, 7_000, "primary"),
        recipient(env, 2_000, "affiliate"),
        recipient(env, 1_000, "treasury"),
    ]
}

fn mint_token(env: &Env, to: &Address, amount: i128) -> Address {
    let admin = Address::generate(env);
    let sac = env.register_stellar_asset_contract_v2(admin.clone());
    let token_address = sac.address();
    StellarAssetClient::new(env, &token_address).mint(to, &amount);
    token_address
}

#[test]
fn pack_and_unpack_muxed_id() {
    let env = Env::default();
    let contract_id = env.register(SubRouteRouter, ());
    let client = SubRouteRouterClient::new(&env, &contract_id);

    let packed = client.pack_muxed_id(&1, &2);
    assert_eq!(packed, ((1u64) << 32) | 2);
    assert_eq!(client.unpack_muxed_id(&packed), (1, 2));

    let max = client.pack_muxed_id(&u32::MAX, &u32::MAX);
    assert_eq!(max, u64::MAX);
    assert_eq!(client.unpack_muxed_id(&max), (u32::MAX, u32::MAX));

    assert_eq!(pack_id(42, 7), ((42u64) << 32) | 7);
    assert_eq!(unpack_id(pack_id(42, 7)), (42, 7));
}

#[test]
fn register_and_read_rule() {
    let (env, _id, client) = setup();
    let owner = Address::generate(&env);
    let recipients = three_way(&env);
    let label = String::from_str(&env, "Atlas Studio");

    let rule = client.register_rule(&owner, &1, &1, &label, &recipients);
    assert_eq!(rule.muxed_id, pack_id(1, 1));
    assert_eq!(rule.tenant_id, 1);
    assert_eq!(rule.rule_id, 1);
    assert_eq!(rule.recipients.len(), 3);
    assert!(rule.active);

    let fetched = client.get_rule(&pack_id(1, 1));
    assert_eq!(fetched.label, label);

    let stats = client.get_stats();
    assert_eq!(stats.rule_count, 1);
    assert_eq!(stats.tenant_count, 1);
}

#[test]
fn rejects_invalid_bps_sum() {
    let (env, _id, client) = setup();
    let owner = Address::generate(&env);
    let bad = vec![
        &env,
        recipient(&env, 6_000, "primary"),
        recipient(&env, 3_000, "treasury"),
    ];
    let result = client.try_register_rule(
        &owner,
        &1,
        &1,
        &String::from_str(&env, "Bad bps"),
        &bad,
    );
    assert_eq!(result, Err(Ok(Error::InvalidBps)));
}

#[test]
fn rejects_empty_recipients() {
    let (env, _id, client) = setup();
    let owner = Address::generate(&env);
    let empty: Vec<SplitRecipient> = Vec::new(&env);
    let result = client.try_register_rule(
        &owner,
        &1,
        &1,
        &String::from_str(&env, "Empty"),
        &empty,
    );
    assert_eq!(result, Err(Ok(Error::EmptyRecipients)));
}

#[test]
fn rejects_duplicate_recipients() {
    let (env, _id, client) = setup();
    let owner = Address::generate(&env);
    let shared = Address::generate(&env);
    let dup = vec![
        &env,
        SplitRecipient {
            address: shared.clone(),
            bps: 5_000,
            role: String::from_str(&env, "primary"),
        },
        SplitRecipient {
            address: shared,
            bps: 5_000,
            role: String::from_str(&env, "treasury"),
        },
    ];
    let result = client.try_register_rule(
        &owner,
        &1,
        &1,
        &String::from_str(&env, "Dup"),
        &dup,
    );
    assert_eq!(result, Err(Ok(Error::DuplicateRecipient)));
}

#[test]
fn unauthorized_update_is_rejected() {
    let env = Env::default();
    let contract_id = env.register(SubRouteRouter, ());
    let client = SubRouteRouterClient::new(&env, &contract_id);

    let owner = Address::generate(&env);
    let attacker = Address::generate(&env);
    let recipients = three_way(&env);
    let label = String::from_str(&env, "Owned");

    env.mock_all_auths();
    client.register_rule(&owner, &9, &1, &label, &recipients);

    env.mock_auths(&[MockAuth {
        address: &attacker,
        invoke: &MockAuthInvoke {
            contract: &contract_id,
            fn_name: "update_rule",
            args: (
                attacker.clone(),
                9u32,
                1u32,
                String::from_str(&env, "Hijack"),
                recipients.clone(),
            )
                .into_val(&env),
            sub_invokes: &[],
        },
    }]);

    let result = client.try_update_rule(
        &attacker,
        &9,
        &1,
        &String::from_str(&env, "Hijack"),
        &recipients,
    );
    assert_eq!(result, Err(Ok(Error::Unauthorized)));

    let stored = client.get_rule(&pack_id(9, 1));
    assert_eq!(stored.label, label);
    assert_eq!(stored.owner, owner);
}

#[test]
fn owner_can_update_rule() {
    let (env, _id, client) = setup();
    let owner = Address::generate(&env);
    let recipients = three_way(&env);
    client.register_rule(
        &owner,
        &3,
        &4,
        &String::from_str(&env, "Before"),
        &recipients,
    );

    let updated_recipients = vec![
        &env,
        recipient(&env, 8_000, "primary"),
        recipient(&env, 2_000, "treasury"),
    ];
    let updated = client.update_rule(
        &owner,
        &3,
        &4,
        &String::from_str(&env, "After"),
        &updated_recipients,
    );
    assert_eq!(updated.label, String::from_str(&env, "After"));
    assert_eq!(updated.recipients.len(), 2);
}

#[test]
fn multi_recipient_split_conserves_amount() {
    let (env, contract_id, client) = setup();
    let owner = Address::generate(&env);
    let payer = Address::generate(&env);
    let recipients = three_way(&env);
    client.register_rule(
        &owner,
        &1,
        &1,
        &String::from_str(&env, "Split"),
        &recipients,
    );

    let amount: i128 = 1_000_0000;
    let token = mint_token(&env, &payer, amount);
    let token_client = TokenClient::new(&env, &token);

    let record = client.route_payment(
        &payer,
        &token,
        &pack_id(1, 1),
        &amount,
        &String::from_str(&env, "inv-1001"),
    );

    assert_eq!(record.amount, amount);
    assert_eq!(record.payouts.len(), 3);

    let mut distributed: i128 = 0;
    let mut i = 0;
    while i < record.payouts.len() {
        let payout = record.payouts.get(i).unwrap();
        distributed += payout.amount;
        assert_eq!(token_client.balance(&payout.address), payout.amount);
        i += 1;
    }
    assert_eq!(distributed, amount);
    assert_eq!(token_client.balance(&payer), 0);
    assert_eq!(token_client.balance(&contract_id), 0);

    let stats = client.get_stats();
    assert_eq!(stats.total_routed, amount);
    assert_eq!(stats.split_count, 1);

    let recent = client.list_recent_splits(&8);
    assert_eq!(recent.len(), 1);
    assert_eq!(recent.get(0).unwrap().memo_ref, String::from_str(&env, "inv-1001"));
}

#[test]
fn rounding_dust_goes_to_primary_recipient() {
    let (env, contract_id, client) = setup();
    let owner = Address::generate(&env);
    let payer = Address::generate(&env);

    // 3333 / 3333 / 3334 bps cannot divide 10 stroops evenly.
    let recipients = vec![
        &env,
        recipient(&env, 3_333, "primary"),
        recipient(&env, 3_333, "affiliate"),
        recipient(&env, 3_334, "treasury"),
    ];
    client.register_rule(
        &owner,
        &2,
        &7,
        &String::from_str(&env, "Dust"),
        &recipients,
    );

    let amount: i128 = 10;
    let token = mint_token(&env, &payer, 100);
    let token_client = TokenClient::new(&env, &token);

    let record = client.route_payment(
        &payer,
        &token,
        &pack_id(2, 7),
        &amount,
        &String::from_str(&env, "dust"),
    );

    let primary = record.payouts.get(0).unwrap();
    let second = record.payouts.get(1).unwrap();
    let third = record.payouts.get(2).unwrap();

    // floor(10 * 3333 / 10000) = 3, floor(10 * 3334 / 10000) = 3
    // remainder 10 - 3 - 3 = 4 goes to primary
    assert_eq!(second.amount, 3);
    assert_eq!(third.amount, 3);
    assert_eq!(primary.amount, 4);
    assert_eq!(primary.amount + second.amount + third.amount, amount);
    assert_eq!(token_client.balance(&contract_id), 0);
}

#[test]
fn list_rules_returns_registered_routes() {
    let (env, _id, client) = setup();
    let owner = Address::generate(&env);
    client.register_rule(
        &owner,
        &1,
        &1,
        &String::from_str(&env, "A"),
        &three_way(&env),
    );
    client.register_rule(
        &owner,
        &1,
        &2,
        &String::from_str(&env, "B"),
        &three_way(&env),
    );
    client.register_rule(
        &owner,
        &2,
        &1,
        &String::from_str(&env, "C"),
        &three_way(&env),
    );

    let rules = client.list_rules(&10);
    assert_eq!(rules.len(), 3);
    let stats = client.get_stats();
    assert_eq!(stats.rule_count, 3);
    assert_eq!(stats.tenant_count, 2);
}

#[test]
fn rejects_zero_amount_route() {
    let (env, _id, client) = setup();
    let owner = Address::generate(&env);
    let payer = Address::generate(&env);
    client.register_rule(
        &owner,
        &1,
        &1,
        &String::from_str(&env, "Zero"),
        &three_way(&env),
    );
    let token = mint_token(&env, &payer, 100);
    let result = client.try_route_payment(
        &payer,
        &token,
        &pack_id(1, 1),
        &0,
        &String::from_str(&env, "zero"),
    );
    assert_eq!(result, Err(Ok(Error::InvalidAmount)));
}
