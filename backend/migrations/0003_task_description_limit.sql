do $$
begin
    alter table tasks
        add constraint tasks_description_length_check
        check (length(description) <= 20000);
exception
    when duplicate_object then null;
end $$;
