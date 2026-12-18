# refdoom: headless linuxdoom-1.10 reference build (macOS, clang, 64-bit)
CC=cc
CFLAGS=-std=gnu89 -O1 -g -DNORMALUNIX -Wall -Wno-pointer-sign -Wno-parentheses -Wno-unused-variable -Wno-unused-but-set-variable -Wno-missing-braces -Wno-unused-const-variable -Wno-dangling-else -Wno-switch
SRCS=$(filter-out i_main.c,$(wildcard *.c)) i_main.c
OBJS=$(SRCS:.c=.o)

refdoom: $(OBJS)
	$(CC) $(CFLAGS) $(OBJS) -o refdoom -lm

%.o: %.c
	$(CC) $(CFLAGS) -c $< -o $@

clean:
	rm -f *.o refdoom
