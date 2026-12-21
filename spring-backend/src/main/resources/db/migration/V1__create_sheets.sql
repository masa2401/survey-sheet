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

create table sheet_pdfs (
    sheet_id   uuid        not null,
    content    bytea       not null,
    created_at timestamptz not null,
    primary key (sheet_id),
    constraint fk_sheet_pdfs_sheet_id foreign key (sheet_id) references sheets (id) on delete cascade
);
