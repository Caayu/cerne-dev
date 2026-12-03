int main() {
    int* potion = new int(50);
    int* alias = potion;
    delete potion;
    *alias = 0;
    return 0;
}
