create table sheets (
    id              uuid        not null,
    idempotency_key uuid        not null,
    user_name       text        not null,
    answer          jsonb       not null,
    created_at      timestamptz not null,
    expires_at      timestamptz not null,
    primary key (id),
    constraint uk_sheets_idempotency_key unique (idempotency_key)
);

create index idx_sheets_expires_at on sheets (expires_at);
