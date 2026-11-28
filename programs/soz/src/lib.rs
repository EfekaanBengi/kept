use anchor_lang::prelude::*;
use solana_sha256_hasher::hash;
use anchor_spl::token::{self, Mint, Token, TokenAccount, Transfer};

declare_id!("6DBpHpJdA6833PX8CY17mHP1J7j1KurcbsmsqCwmTAmc");

#[program]
pub mod soz {
    use super::*;

    #[allow(clippy::too_many_arguments)]
    pub fn create_group(
        ctx: Context<CreateGroup>,
        group_id: u64,
        entry_amount: u64,
        start_ts: i64,
        day_length: i64,
        total_days: u16,
        required_checkins: u16,
        max_members: u16,
        is_public: bool,
        invite_hash: [u8; 32],
        attestor: Pubkey,
        metadata_hash: [u8; 32],
    ) -> Result<()> {
        let now = Clock::get()?.unix_timestamp;
        require!(entry_amount > 0, SozError::InvalidParams);
        require!(start_ts > now, SozError::InvalidParams);
        require!(day_length > 0 && total_days > 0, SozError::InvalidParams);
        require!(
            required_checkins >= 1 && required_checkins <= total_days,
            SozError::InvalidParams
        );
        require!(max_members >= 2, SozError::InvalidParams);
        if !is_public {
            require!(invite_hash != [0u8; 32], SozError::InvalidParams);
        }
        // Ensure the end timestamp fits in i64.
        end_ts(start_ts, day_length, total_days)?;

        let g = &mut ctx.accounts.group;
        g.creator = ctx.accounts.creator.key();
        g.mint = ctx.accounts.mint.key();
        g.attestor = attestor;
        g.group_id = group_id;
        g.entry_amount = entry_amount;
        g.start_ts = start_ts;
        g.day_length = day_length;
        g.total_days = total_days;
        g.required_checkins = required_checkins;
        g.max_members = max_members;
        g.member_count = 0;
        g.completed_count = 0;
        g.total_deposited = 0;
        g.is_public = is_public;
        g.invite_hash = if is_public { [0u8; 32] } else { invite_hash };
        g.metadata_hash = metadata_hash;
        g.bump = ctx.bumps.group;
        Ok(())
    }

    pub fn join_group(ctx: Context<JoinGroup>, invite_code: Option<String>) -> Result<()> {
        let now = Clock::get()?.unix_timestamp;
        let g = &ctx.accounts.group;
        require!(now < g.start_ts, SozError::GroupAlreadyStarted);
        require!(g.member_count < g.max_members, SozError::GroupFull);
        if !g.is_public {
            let code = invite_code.ok_or(SozError::InvalidInviteCode)?;
            require!(
                hash(code.as_bytes()).to_bytes() == g.invite_hash,
                SozError::InvalidInviteCode
            );
        }

        token::transfer(
            CpiContext::new(
                ctx.accounts.token_program.key(),
                Transfer {
                    from: ctx.accounts.user_token.to_account_info(),
                    to: ctx.accounts.vault.to_account_info(),
                    authority: ctx.accounts.user.to_account_info(),
                },
            ),
            g.entry_amount,
        )?;

        let entry = g.entry_amount;
        let g = &mut ctx.accounts.group;
        g.member_count = g.member_count.checked_add(1).ok_or(SozError::MathOverflow)?;
        g.total_deposited = g
            .total_deposited
            .checked_add(entry)
            .ok_or(SozError::MathOverflow)?;

        let m = &mut ctx.accounts.member;
        m.group = g.key();
        m.user = ctx.accounts.user.key();
        m.checkin_count = 0;
        m.last_day = u32::MAX;
        m.completed = false;
        m.claimed = false;
        m.bump = ctx.bumps.member;
        Ok(())
    }

    pub fn submit_checkin(ctx: Context<SubmitCheckin>, day: u32, photo_hash: [u8; 32]) -> Result<()> {
        let now = Clock::get()?.unix_timestamp;
        let g = &ctx.accounts.group;
        require!(now >= g.start_ts, SozError::GroupNotStarted);
        let current = current_day(g, now)?;
        require!(current < g.total_days as i64, SozError::ChallengeEnded);
        require!(day as i64 == current, SozError::WrongDay);

        let c = &mut ctx.accounts.checkin;
        c.member = ctx.accounts.member.key();
        c.day = day;
        c.photo_hash = photo_hash;
        c.submitted_ts = now;
        c.flag_count = 0;
        c.rejected = false;
        c.bump = ctx.bumps.checkin;

        let required = g.required_checkins;
        let m = &mut ctx.accounts.member;
        m.checkin_count = m.checkin_count.checked_add(1).ok_or(SozError::MathOverflow)?;
        m.last_day = day;
        if !m.completed && m.checkin_count >= required {
            m.completed = true;
            let g = &mut ctx.accounts.group;
            g.completed_count = g.completed_count.checked_add(1).ok_or(SozError::MathOverflow)?;
        }
        Ok(())
    }

    pub fn flag_checkin(ctx: Context<FlagCheckin>) -> Result<()> {
        let now = Clock::get()?.unix_timestamp;
        let g = &ctx.accounts.group;
        let c = &ctx.accounts.checkin;
        require!(!c.rejected, SozError::AlreadyRejected);
        let window_end = c
            .submitted_ts
            .checked_add(g.day_length)
            .ok_or(SozError::MathOverflow)?;
        require!(now <= window_end, SozError::FlagWindowClosed);

        let f = &mut ctx.accounts.flag;
        f.checkin = c.key();
        f.flagger = ctx.accounts.flagger.key();
        f.bump = ctx.bumps.flag;

        let voters = (g.member_count as u32).saturating_sub(1);
        let required = g.required_checkins;
        let c = &mut ctx.accounts.checkin;
        c.flag_count = c.flag_count.checked_add(1).ok_or(SozError::MathOverflow)?;

        // Majority of members excluding the owner rejects the check-in.
        if (c.flag_count as u32) * 2 > voters {
            c.rejected = true;
            let owner = &mut ctx.accounts.owner_member;
            owner.checkin_count = owner
                .checkin_count
                .checked_sub(1)
                .ok_or(SozError::MathOverflow)?;
            if owner.completed && owner.checkin_count < required {
                owner.completed = false;
                let g = &mut ctx.accounts.group;
                g.completed_count = g
                    .completed_count
                    .checked_sub(1)
                    .ok_or(SozError::MathOverflow)?;
            }
        }
        Ok(())
    }

    pub fn claim(ctx: Context<Claim>) -> Result<()> {
        let now = Clock::get()?.unix_timestamp;
        let g = &ctx.accounts.group;
        let m = &ctx.accounts.member;
        require!(!m.claimed, SozError::AlreadyClaimed);
        let opens = end_ts(g.start_ts, g.day_length, g.total_days)?
            .checked_add(g.day_length)
            .ok_or(SozError::MathOverflow)?;
        require!(now >= opens, SozError::ClaimNotOpen);

        let amount = if g.completed_count > 0 {
            require!(m.completed, SozError::NotEligible);
            g.total_deposited
                .checked_div(g.completed_count as u64)
                .ok_or(SozError::MathOverflow)?
        } else {
            g.entry_amount
        };

        let creator = g.creator;
        let id_bytes = g.group_id.to_le_bytes();
        let bump = [g.bump];
        let seeds: &[&[u8]] = &[b"group", creator.as_ref(), &id_bytes, &bump];
        let signer = &[seeds];

        token::transfer(
            CpiContext::new_with_signer(
                ctx.accounts.token_program.key(),
                Transfer {
                    from: ctx.accounts.vault.to_account_info(),
                    to: ctx.accounts.user_token.to_account_info(),
                    authority: ctx.accounts.group.to_account_info(),
                },
                signer,
            ),
            amount,
        )?;

        ctx.accounts.member.claimed = true;
        Ok(())
    }
}

fn current_day(g: &Group, now: i64) -> Result<i64> {
    let elapsed = now.checked_sub(g.start_ts).ok_or(SozError::MathOverflow)?;
    Ok(elapsed.checked_div(g.day_length).ok_or(SozError::MathOverflow)?)
}

fn end_ts(start_ts: i64, day_length: i64, total_days: u16) -> Result<i64> {
    let span = day_length
        .checked_mul(total_days as i64)
        .ok_or(SozError::MathOverflow)?;
    Ok(start_ts.checked_add(span).ok_or(SozError::MathOverflow)?)
}

// ---------- Accounts ----------

#[account]
#[derive(InitSpace)]
pub struct Group {
    pub creator: Pubkey,
    pub mint: Pubkey,
    pub attestor: Pubkey,
    pub group_id: u64,
    pub entry_amount: u64,
    pub start_ts: i64,
    pub day_length: i64,
    pub total_days: u16,
    pub required_checkins: u16,
    pub max_members: u16,
    pub member_count: u16,
    pub completed_count: u16,
    pub total_deposited: u64,
    pub is_public: bool,
    pub invite_hash: [u8; 32],
    pub metadata_hash: [u8; 32],
    pub bump: u8,
}

#[account]
#[derive(InitSpace)]
pub struct Member {
    pub group: Pubkey,
    pub user: Pubkey,
    pub checkin_count: u16,
    pub last_day: u32,
    pub completed: bool,
    pub claimed: bool,
    pub bump: u8,
}

#[account]
#[derive(InitSpace)]
pub struct Checkin {
    pub member: Pubkey,
    pub day: u32,
    pub photo_hash: [u8; 32],
    pub submitted_ts: i64,
    pub flag_count: u16,
    pub rejected: bool,
    pub bump: u8,
}

#[account]
#[derive(InitSpace)]
pub struct Flag {
    pub checkin: Pubkey,
    pub flagger: Pubkey,
    pub bump: u8,
}

// ---------- Contexts ----------

#[derive(Accounts)]
#[instruction(group_id: u64)]
pub struct CreateGroup<'info> {
    #[account(mut)]
    pub creator: Signer<'info>,
    #[account(
        init,
        payer = creator,
        space = 8 + Group::INIT_SPACE,
        seeds = [b"group", creator.key().as_ref(), &group_id.to_le_bytes()],
        bump
    )]
    pub group: Account<'info, Group>,
    pub mint: Account<'info, Mint>,
    #[account(
        init,
        payer = creator,
        seeds = [b"vault", group.key().as_ref()],
        bump,
        token::mint = mint,
        token::authority = group
    )]
    pub vault: Account<'info, TokenAccount>,
    pub token_program: Program<'info, Token>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct JoinGroup<'info> {
    #[account(mut)]
    pub user: Signer<'info>,
    #[account(mut)]
    pub group: Account<'info, Group>,
    #[account(
        init,
        payer = user,
        space = 8 + Member::INIT_SPACE,
        seeds = [b"member", group.key().as_ref(), user.key().as_ref()],
        bump
    )]
    pub member: Account<'info, Member>,
    #[account(
        mut,
        token::mint = group.mint,
        token::authority = user
    )]
    pub user_token: Account<'info, TokenAccount>,
    #[account(mut, seeds = [b"vault", group.key().as_ref()], bump)]
    pub vault: Account<'info, TokenAccount>,
    pub token_program: Program<'info, Token>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
#[instruction(day: u32)]
pub struct SubmitCheckin<'info> {
    #[account(mut)]
    pub user: Signer<'info>,
    #[account(address = group.attestor @ SozError::InvalidAttestor)]
    pub attestor: Signer<'info>,
    #[account(mut)]
    pub group: Account<'info, Group>,
    #[account(
        mut,
        seeds = [b"member", group.key().as_ref(), user.key().as_ref()],
        bump = member.bump,
        has_one = group,
        has_one = user @ SozError::NotAMember
    )]
    pub member: Account<'info, Member>,
    #[account(
        init,
        payer = user,
        space = 8 + Checkin::INIT_SPACE,
        seeds = [b"checkin", member.key().as_ref(), &day.to_le_bytes()],
        bump
    )]
    pub checkin: Account<'info, Checkin>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct FlagCheckin<'info> {
    #[account(mut)]
    pub flagger: Signer<'info>,
    #[account(mut)]
    pub group: Account<'info, Group>,
    #[account(
        seeds = [b"member", group.key().as_ref(), flagger.key().as_ref()],
        bump = flagger_member.bump,
        has_one = group @ SozError::NotAMember
    )]
    pub flagger_member: Account<'info, Member>,
    #[account(
        mut,
        has_one = group,
        constraint = owner_member.key() != flagger_member.key() @ SozError::CannotFlagOwnCheckin
    )]
    pub owner_member: Account<'info, Member>,
    #[account(
        mut,
        seeds = [b"checkin", owner_member.key().as_ref(), &checkin.day.to_le_bytes()],
        bump = checkin.bump,
        constraint = checkin.member == owner_member.key() @ SozError::NotAMember
    )]
    pub checkin: Account<'info, Checkin>,
    #[account(
        init,
        payer = flagger,
        space = 8 + Flag::INIT_SPACE,
        seeds = [b"flag", checkin.key().as_ref(), flagger.key().as_ref()],
        bump
    )]
    pub flag: Account<'info, Flag>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct Claim<'info> {
    #[account(mut)]
    pub user: Signer<'info>,
    pub group: Account<'info, Group>,
    #[account(
        mut,
        seeds = [b"member", group.key().as_ref(), user.key().as_ref()],
        bump = member.bump,
        has_one = group,
        has_one = user @ SozError::NotAMember
    )]
    pub member: Account<'info, Member>,
    #[account(
        mut,
        token::mint = group.mint,
        token::authority = user
    )]
    pub user_token: Account<'info, TokenAccount>,
    #[account(mut, seeds = [b"vault", group.key().as_ref()], bump)]
    pub vault: Account<'info, TokenAccount>,
    pub token_program: Program<'info, Token>,
}

// ---------- Errors ----------

#[error_code]
pub enum SozError {
    #[msg("Invalid parameters")]
    InvalidParams,
    #[msg("Group has already started")]
    GroupAlreadyStarted,
    #[msg("Group has not started yet")]
    GroupNotStarted,
    #[msg("Group is full")]
    GroupFull,
    #[msg("Invalid invite code")]
    InvalidInviteCode,
    #[msg("Check-in day does not match the current day")]
    WrongDay,
    #[msg("Challenge has ended")]
    ChallengeEnded,
    #[msg("Invalid attestor")]
    InvalidAttestor,
    #[msg("Not a member of this group")]
    NotAMember,
    #[msg("Cannot flag your own check-in")]
    CannotFlagOwnCheckin,
    #[msg("Flag window is closed")]
    FlagWindowClosed,
    #[msg("Check-in already rejected")]
    AlreadyRejected,
    #[msg("Claim is not open yet")]
    ClaimNotOpen,
    #[msg("Not eligible to claim")]
    NotEligible,
    #[msg("Already claimed")]
    AlreadyClaimed,
    #[msg("Math overflow")]
    MathOverflow,
}
